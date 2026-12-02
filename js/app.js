const $ = id => document.getElementById(id);
const listaProductos = $("listaProductos");
const buscador = $("buscador");
const categoria = $("categoria");
const panelCarrito = $("panelCarrito");
const overlay = $("overlay");
const itemsCarrito = $("itemsCarrito");
const contadorCarrito = $("contadorCarrito");
const moneda = new Intl.NumberFormat("es-PE", {
    style: "currency", currency: "PEN"
});

let favoritos = [];
try {
    const guardados = JSON.parse(localStorage.getItem("urbanModeFavoritos") || "[]");
    if (Array.isArray(guardados)) {
        favoritos = guardados.filter(id => productos.some(p => p.id === id));
    }
} catch (e) {
    favoritos = [];
}

let cuponAplicado = false;
let carrito = [];

function normalizarTexto(texto) {
    return texto.toLowerCase().normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "").trim();
}

function guardarFavoritos() {
    try {
        localStorage.setItem("urbanModeFavoritos", JSON.stringify(favoritos));
    } catch (e) {
        console.warn("No se pudieron guardar los favoritos.");
    }
}

function alternarFavorito(id) {
    if (favoritos.includes(id)) {
        favoritos = favoritos.filter(x => x !== id);
        mostrarNotificacion("Producto eliminado de favoritos.");
    } else {
        favoritos.push(id);
        mostrarNotificacion("Producto agregado a favoritos.");
    }
    guardarFavoritos();
    filtrarProductos();
}

function ordenarProductos(lista) {
    const copia = [...lista];
    const orden = $("ordenar").value;

    if (orden === "precio-asc") {
        copia.sort((a, b) => a.precio - b.precio);
    } else if (orden === "precio-desc") {
        copia.sort((a, b) => b.precio - a.precio);
    } else if (orden === "nombre-asc") {
        copia.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    }
    return copia;
}

function mostrarProductos(lista) {
    listaProductos.innerHTML = "";
    $("resultadoBusqueda").textContent = `${lista.length} producto(s)`;

    if (!lista.length) {
        listaProductos.textContent = "No se encontraron productos.";
        return;
    }

    lista.forEach((p, i) => {
        const tarjeta = document.createElement("article");
        tarjeta.className = "producto";
        tarjeta.style.animationDelay = `${i * 60}ms`;
        const tallas = p.tallas.map(t => `<option>${t}</option>`).join("");
        const esFavorito = favoritos.includes(p.id);

        tarjeta.innerHTML = `
            <div class="producto-imagen">
                <img src="${p.imagen}" alt="${p.nombre}" loading="lazy">
            </div>
            <div class="producto-info">
                <div class="producto-titulo">
                    <span class="categoria-producto">${p.categoria}</span>
                    <button class="btn-favorito ${esFavorito ? "activo" : ""}"
                        data-favorito="${p.id}"
                        aria-label="${esFavorito ? "Quitar de favoritos" : "Agregar a favoritos"}"
                        aria-pressed="${esFavorito}">
                        ${esFavorito ? "♥" : "♡"}
                    </button>
                </div>
                <h3>${p.nombre}</h3>
                <p class="precio">${moneda.format(p.precio)}</p>
                <label for="talla-${p.id}">Seleccione talla:</label>
                <select id="talla-${p.id}" class="talla">${tallas}</select>
                <button class="btn-principal" data-id="${p.id}">
                    Agregar al carrito
                </button>
            </div>`;
        listaProductos.appendChild(tarjeta);
    });
}

function filtrarProductos() {
    const texto = normalizarTexto(buscador.value);
    const cat = categoria.value;
    const soloFavoritos = $("filtroFavoritos").value;

    const filtrados = productos.filter(p =>
        normalizarTexto(p.nombre).includes(texto) &&
        (cat === "todos" || p.categoria === cat) &&
        (soloFavoritos === "todos" || favoritos.includes(p.id))
    );
    mostrarProductos(ordenarProductos(filtrados));
}

buscador.addEventListener("input", filtrarProductos);
categoria.addEventListener("change", filtrarProductos);
$("ordenar").addEventListener("change", filtrarProductos);
$("filtroFavoritos").addEventListener("change", filtrarProductos);

function agregarAlCarrito(id, talla) {
    const p = productos.find(x => x.id === id);
    if (!p || !p.tallas.includes(talla)) return;

    const item = carrito.find(x => x.id === id && x.talla === talla);
    if (item) item.cantidad++;
    else carrito.push({
        id: p.id, nombre: p.nombre, precio: p.precio,
        imagen: p.imagen, talla, cantidad: 1
    });

    actualizarCarrito();
    animarContador();
    mostrarNotificacion(`${p.nombre} agregado al carrito.`);
}

listaProductos.addEventListener("click", e => {
    const botonFavorito = e.target.closest("button[data-favorito]");
    if (botonFavorito) {
        alternarFavorito(Number(botonFavorito.dataset.favorito));
        return;
    }

    const botonCarrito = e.target.closest("button[data-id]");
    if (!botonCarrito) return;
    const id = Number(botonCarrito.dataset.id);
    agregarAlCarrito(id, $("talla-" + id).value);
});

function abrirCarrito() {
    panelCarrito.inert = false;
    panelCarrito.classList.add("activo");
    overlay.classList.add("activo");
    $("cerrarCarrito").focus();
}

function cerrarCarrito() {
    $("btnCarrito").focus();
    panelCarrito.classList.remove("activo");
    overlay.classList.remove("activo");
    panelCarrito.inert = true;
}

$("btnCarrito").addEventListener("click", abrirCarrito);
$("cerrarCarrito").addEventListener("click", cerrarCarrito);
overlay.addEventListener("click", cerrarCarrito);
document.addEventListener("keydown", e => {
    if (e.key === "Escape" && panelCarrito.classList.contains("activo")) cerrarCarrito();
});

function calcularSubtotal() {
    return carrito.reduce(
        (s, x) => s + Math.round(x.precio * 100) * x.cantidad, 0
    ) / 100;
}

function calcularEnvio() {
    const subtotal = calcularSubtotal();
    if (subtotal === 0 || subtotal >= 200) return 0;
    return 15;
}

function calcularDescuento() {
    if (!cuponAplicado) return 0;
    return Math.round(calcularSubtotal() * 10) / 100;
}

function calcularTotal() {
    return Math.max(0, calcularSubtotal() + calcularEnvio() - calcularDescuento());
}

function actualizarCarrito() {
    itemsCarrito.innerHTML = "";
    if (!carrito.length) itemsCarrito.textContent = "Su carrito está vacío.";

    carrito.forEach((x, i) => {
        const item = document.createElement("article");
        item.className = "item-carrito";
        item.innerHTML = `
            <img src="${x.imagen}" alt="${x.nombre}">
            <div class="item-info">
                <h4>${x.nombre}</h4>
                <p>Talla: ${x.talla}</p>
                <p>Precio: ${moneda.format(x.precio)}</p>
                <div class="cantidad">
                    <button data-accion="restar" data-indice="${i}" aria-label="Restar">−</button>
                    <span>${x.cantidad}</span>
                    <button data-accion="sumar" data-indice="${i}" aria-label="Sumar">+</button>
                </div>
                <p>Subtotal: ${moneda.format(x.precio * x.cantidad)}</p>
                <button class="btn-eliminar" data-accion="eliminar"
                    data-indice="${i}">Eliminar</button>
            </div>`;
        itemsCarrito.appendChild(item);
    });

    const subtotal = calcularSubtotal();
    const envio = calcularEnvio();
    $("subtotalCarrito").textContent = moneda.format(subtotal);
    $("envioCarrito").textContent = envio === 0 && subtotal > 0
        ? "Gratis" : moneda.format(envio);
    $("descuentoCarrito").textContent = "-" + moneda.format(calcularDescuento());
    $("totalCarrito").textContent = moneda.format(calcularTotal());
    $("avisoEnvio").textContent = subtotal >= 200
        ? "¡Tu compra tiene envío gratis!"
        : `Te faltan ${moneda.format(Math.max(0, 200 - subtotal))} para obtener envío gratis.`;

    contadorCarrito.textContent = carrito.reduce((s, x) => s + x.cantidad, 0);
    $("btnComprar").disabled = !carrito.length;
    $("btnVaciar").disabled = !carrito.length;
    guardarCarrito();
}

itemsCarrito.addEventListener("click", e => {
    const b = e.target.closest("button[data-accion]");
    if (!b) return;
    const i = Number(b.dataset.indice);
    if (!carrito[i]) return;

    if (b.dataset.accion === "sumar") carrito[i].cantidad++;
    else if (b.dataset.accion === "restar") {
        carrito[i].cantidad--;
        if (carrito[i].cantidad === 0) carrito.splice(i, 1);
    } else if (b.dataset.accion === "eliminar") {
        carrito.splice(i, 1);
    }
    actualizarCarrito();
});

function guardarCarrito() {
    try {
        localStorage.setItem("urbanModeCarrito", JSON.stringify(carrito));
    } catch (e) {
        console.warn("No se pudo guardar el carrito.");
    }
}

function cargarCarrito() {
    try {
        const datos = JSON.parse(localStorage.getItem("urbanModeCarrito") || "[]");
        if (!Array.isArray(datos)) return [];
        return datos.flatMap(x => {
            if (!x || typeof x !== "object") return [];
            const p = productos.find(p => p.id === x.id);
            if (!p || !p.tallas.includes(x.talla) ||
                !Number.isSafeInteger(x.cantidad) || x.cantidad <= 0) return [];
            return [{
                id: p.id, nombre: p.nombre, precio: p.precio,
                imagen: p.imagen, talla: x.talla, cantidad: x.cantidad
            }];
        });
    } catch (e) {
        return [];
    }
}

function animarContador() {
    contadorCarrito.classList.remove("pulso");
    void contadorCarrito.offsetWidth;
    contadorCarrito.classList.add("pulso");
}

let temporizadorNotificacion;
function mostrarNotificacion(mensaje) {
    clearTimeout(temporizadorNotificacion);
    const n = $("notificacion");
    n.textContent = mensaje;
    n.classList.add("visible");
    temporizadorNotificacion = setTimeout(() => {
        n.classList.remove("visible");
    }, 2500);
}

$("btnCupon").addEventListener("click", () => {
    const codigo = $("codigoCupon").value.trim().toUpperCase();

    if (codigo === "URBAN10") {
        cuponAplicado = true;
        $("mensajeCupon").textContent = "¡Cupón aplicado! Tienes 10% de descuento.";
        $("mensajeCupon").classList.add("cupon-correcto");
        mostrarNotificacion("¡Cupón URBAN10 aplicado!");
    } else {
        cuponAplicado = false;
        $("mensajeCupon").textContent = "Código incorrecto. Intenta con URBAN10.";
        $("mensajeCupon").classList.remove("cupon-correcto");
        mostrarNotificacion("Código de cupón incorrecto.");
    }
    actualizarCarrito();
});

$("codigoCupon").addEventListener("keydown", e => {
    if (e.key === "Enter") $("btnCupon").click();
});

$("btnVaciar").addEventListener("click", () => {
    if (carrito.length && confirm("¿Desea eliminar todos los productos?")) {
        carrito = [];
        actualizarCarrito();
        mostrarNotificacion("Carrito vaciado correctamente.");
    }
});

$("btnComprar").addEventListener("click", () => {
    if (!carrito.length) return;
    if (confirm("SIMULACIÓN DE COMPRA\nTotal: " + moneda.format(calcularTotal())
        + "\n¿Desea confirmar su pedido?")) {
        carrito = [];
        cuponAplicado = false;
        $("codigoCupon").value = "";
        $("mensajeCupon").textContent = "Usa URBAN10 para obtener 10% de descuento.";
        $("mensajeCupon").classList.remove("cupon-correcto");
        actualizarCarrito();
        cerrarCarrito();
        mostrarNotificacion("¡Pedido simulado correctamente!");
    }
});

carrito = cargarCarrito();
filtrarProductos();
actualizarCarrito();
