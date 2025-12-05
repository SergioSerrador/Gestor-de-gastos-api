import {
  CrearGasto,
  calcularTotalGastos,
  calcularBalance
} from './gestionPresupuesto.js';

let usuarioActual = null;
const BASE_URL = 'http://localhost:3000';

document.addEventListener('DOMContentLoaded', () => {
  iniciar();
});

// inicio la aplicación configurando todo
function iniciar() {
  ponerBotonPresupuesto();
  configurarLoginUsuario();
  ponerFormularioGasto();
}

// configuro el botón para guardar mi nombre de usuario
function configurarLoginUsuario() {
  const inputUsuario = document.getElementById('usuario');
  const btnEnviar = document.getElementById('btnEnviar');

  btnEnviar.addEventListener('click', () => {
    const nombre = inputUsuario.value.trim();
    if (nombre) {
      usuarioActual = nombre;
      cargarGastosDelServidor();
    }
  });
}

// pido los gastos al servidor (GET) y refresco la pantalla
async function cargarGastosDelServidor() {
  if (!usuarioActual) return;

  try {
    const url = `${BASE_URL}/${usuarioActual}`;
    const response = await fetch(url);
    const datos = await response.json();
    
    refrescarLista(datos);

  } catch (error) {
    // si falla no hago nada
  }
}

// creo el formulario y gestiono el envío de nuevos gastos (POST)
function ponerFormularioGasto() {
  const contenedor = document.getElementById('formularioGasto');
  const form = document.createElement('form');

  const desc = document.createElement('input');
  desc.placeholder = 'descripción';
  desc.required = true;

  const valor = document.createElement('input');
  valor.type = 'number';
  valor.placeholder = 'valor (€)';
  valor.step = '0.01';
  valor.required = true;

  const fecha = document.createElement('input');
  fecha.type = 'date';
  fecha.required = true;

  const etiquetas = document.createElement('input');
  etiquetas.placeholder = 'etiquetas (coma separadas)';

  const btn = document.createElement('button');
  btn.textContent = 'añadir gasto';

  form.append(desc, valor, fecha, etiquetas, btn);
  contenedor.appendChild(form);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (!usuarioActual) return;

    const tags = etiquetas.value ? etiquetas.value.split(',').map(t => t.trim()) : [];
    
    const nuevoGasto = {
      descripcion: desc.value.trim(),
      valor: parseFloat(valor.value),
      fecha: fecha.value,
      etiquetas: tags
    };

    try {
      // envío el nuevo gasto al servidor
      const response = await fetch(`${BASE_URL}/${usuarioActual}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nuevoGasto)
      });

      if (response.ok) {
        form.reset();
        cargarGastosDelServidor();
      }
    } catch (error) {
      
    }
  });
}

// hago la lista de gastos recibida del servidor
function refrescarLista(gastos = []) {
  const cont = document.getElementById('listadoGastos');
  cont.innerHTML = '';

  if (gastos.length === 0) {
    cont.textContent = 'no hay gastos todavía';
  } else {
    gastos.forEach(g => {
      const miGasto = document.createElement('mi-gasto');
      miGasto.gasto = g;
      
      // si el componente me avisa de un cambio, recargo todo
      miGasto.addEventListener('cambioEnServidor', () => {
         cargarGastosDelServidor();
      });
      
      cont.appendChild(miGasto);
    });
  }

  const total = gastos.reduce((sum, g) => sum + parseFloat(g.valor), 0);
  document.getElementById('totalGastos').textContent = `total gastos: ${total.toFixed(2)} €`;
}

class MiGasto extends HTMLElement {
  constructor() {
    super();
    this.shadow = this.attachShadow({ mode: 'open' });
    const plantilla = document.getElementById('plantillaGasto');
    const copia = plantilla.content.cloneNode(true);
    this.shadow.appendChild(copia);
  }

  set gasto(g) {
    this._gasto = g;
    this.mostrarGasto();
  }

  get gasto() {
    return this._gasto;
  }

  mostrarGasto() {
    this.shadow.querySelector('.descripcion').textContent = `descripción: ${this._gasto.descripcion}`;
    this.shadow.querySelector('.valor').textContent = `valor: ${parseFloat(this._gasto.valor).toFixed(2)} €`;
    this.shadow.querySelector('.fecha').textContent = `fecha: ${new Date(this._gasto.fecha).toLocaleDateString()}`;
    this.shadow.querySelector('.etiquetas').textContent = `etiquetas: [${this._gasto.etiquetas ? this._gasto.etiquetas.join(', ') : ''}]`;

    this.configurarBotones();
  }

  configurarBotones() {
    const btnBorrar = this.shadow.querySelector('.btnBorrar');
    const btnEditar = this.shadow.querySelector('.btnEditar');
    const formEditar = this.shadow.querySelector('.form-editar');
    const btnCancelar = this.shadow.querySelector('.btnCancelar');

    // borro el gasto del servidor (DELETE)
    btnBorrar.onclick = async () => {
      if (confirm(`¿borrar "${this._gasto.descripcion}"?`)) {
        try {
          const url = `${BASE_URL}/${usuarioActual}/${this._gasto.id}`;
          
          const response = await fetch(url, { method: 'DELETE' });

          if (response.ok) {
            this.dispatchEvent(new CustomEvent('cambioEnServidor', { bubbles: true }));
          }
        } catch (error) {
           
        }
      }
    };

    btnEditar.onclick = () => {
      formEditar.style.display = 'block';
      this.llenarFormularioEdicion();
    };

    btnCancelar.onclick = () => {
      formEditar.style.display = 'none';
    };

    // actualizo el gasto modificado en el servidor (PUT)
    formEditar.onsubmit = async (e) => {
      e.preventDefault();

      const desc = this.shadow.querySelector('.editarDescripcion').value.trim();
      const valor = parseFloat(this.shadow.querySelector('.editarValor').value);
      const fecha = this.shadow.querySelector('.editarFecha').value;
      const etiquetas = this.shadow.querySelector('.editarEtiquetas').value.split(',').map(t => t.trim()).filter(Boolean);

      const gastoEditado = {
        descripcion: desc,
        valor: valor,
        fecha: fecha,
        etiquetas: etiquetas
      };

      try {
        const url = `${BASE_URL}/${usuarioActual}/${this._gasto.id}`;

        const response = await fetch(url, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(gastoEditado)
        });

        if (response.ok) {
           formEditar.style.display = 'none';
           this.dispatchEvent(new CustomEvent('cambioEnServidor', { bubbles: true }));
        }
      } catch (error) {
         
      }
    };
  }

  llenarFormularioEdicion() {
    this.shadow.querySelector('.editarDescripcion').value = this._gasto.descripcion;
    this.shadow.querySelector('.editarValor').value = this._gasto.valor;
    const fechaISO = new Date(this._gasto.fecha).toISOString().split('T')[0];
    this.shadow.querySelector('.editarFecha').value = fechaISO;
    this.shadow.querySelector('.editarEtiquetas').value = this._gasto.etiquetas ? this._gasto.etiquetas.join(', ') : '';
  }
}

customElements.define('mi-gasto', MiGasto);

 
function ponerBotonPresupuesto() {
  const btn = document.getElementById('btnActualizarPresupuesto');
  btn.addEventListener('click', () => {
     
  });
}