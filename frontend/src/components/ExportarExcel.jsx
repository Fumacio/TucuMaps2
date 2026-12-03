import { useState } from 'react'
import { exportarExcel } from '../api/admin.js'
import { useSesion } from '../context/sesion.js'
import MensajeError from './MensajeError.jsx'

const HOJAS = [
  ['lugares', 'Lugares'],
  ['reportes', 'Reportes de seguridad'],
  ['eventos', 'Eventos'],
]

const NOMBRE_POR_DEFECTO = 'TucuMaps-exportacion.xlsx'

// Baja el archivo con un enlace temporal. La dirección del archivo se libera un rato después:
// algunos navegadores todavía la están leyendo cuando vuelve click().
function guardarArchivo(archivo, nombre) {
  const direccion = URL.createObjectURL(archivo)
  const enlace = document.createElement('a')
  enlace.href = direccion
  enlace.download = nombre
  document.body.append(enlace)
  enlace.click()
  enlace.remove()
  setTimeout(() => URL.revokeObjectURL(direccion), 1000)
}

// RF-26: el botón "Exportar a Excel" del panel. Por defecto baja las tres hojas sin límite de
// fechas; en "Elegir qué exportar" se puede sacar alguna hoja y acotar reportes y eventos por fecha.
function ExportarExcel() {
  const { entrar } = useSesion()
  const [hojas, setHojas] = useState(() => HOJAS.map(([valor]) => valor))
  const [fechas, setFechas] = useState({ desde: '', hasta: '' })
  const [generando, setGenerando] = useState(false)
  const [resultado, setResultado] = useState(null) // { nombre } o { error }

  const sinHojas = hojas.length === 0
  // La API rechaza "hasta" antes de "desde"; se avisa acá sin gastar una de las 10 exportaciones.
  const fechasAlReves = Boolean(fechas.desde && fechas.hasta && fechas.hasta < fechas.desde)

  function cambiarHoja(evento) {
    const { value, checked } = evento.target
    // Se mantiene el orden de HOJAS para que la URL sea siempre la misma.
    setHojas((actuales) =>
      HOJAS.map(([valor]) => valor).filter((valor) => (valor === value ? checked : actuales.includes(valor))),
    )
  }

  function cambiarFecha(evento) {
    const { name, value } = evento.target
    setFechas((actuales) => ({ ...actuales, [name]: value }))
  }

  async function exportar() {
    setGenerando(true)
    setResultado(null)
    try {
      // Con las tres elegidas no hace falta mandar la lista: la API ya da las tres.
      const pedidas = hojas.length === HOJAS.length ? [] : hojas
      const { archivo, nombre } = await exportarExcel({ hojas: pedidas, ...fechas })
      const nombreFinal = nombre ?? NOMBRE_POR_DEFECTO
      guardarArchivo(archivo, nombreFinal)
      setResultado({ nombre: nombreFinal })
    } catch (error) {
      if (error?.codigo === 'NO_AUTENTICADO') entrar(null)
      setResultado({ error })
    } finally {
      setGenerando(false)
    }
  }

  return (
    <section className="exportar" aria-label="Exportar a Excel">
      <button
        type="button"
        className="boton-principal exportar__boton"
        disabled={generando || sinHojas || fechasAlReves}
        onClick={exportar}
      >
        {generando ? 'Generando…' : 'Exportar a Excel'}
      </button>

      <details className="exportar__opciones">
        <summary>Elegir qué exportar</summary>
        <fieldset className="exportar__hojas">
          <legend>Hojas (siempre sale además el Resumen)</legend>
          {HOJAS.map(([valor, etiqueta]) => (
            <label key={valor}>
              <input type="checkbox" value={valor} checked={hojas.includes(valor)} onChange={cambiarHoja} />
              {etiqueta}
            </label>
          ))}
        </fieldset>
        <div className="moderacion__filtros exportar__fechas">
          <label>
            Período desde
            <input type="date" name="desde" value={fechas.desde} onChange={cambiarFecha} />
          </label>
          <label>
            Período hasta
            <input type="date" name="hasta" min={fechas.desde || undefined} value={fechas.hasta} onChange={cambiarFecha} />
          </label>
        </div>
        <p className="moderacion__nota">
          Las fechas filtran los reportes por fecha de envío y los eventos por fecha de inicio. Los lugares van
          siempre todos.
        </p>
      </details>

      {sinHojas && (
        <p className="formulario__error" role="alert">
          Elegí al menos una hoja para exportar.
        </p>
      )}
      {fechasAlReves && (
        <p className="formulario__error" role="alert">
          El final del período no puede ser anterior al comienzo.
        </p>
      )}
      {resultado?.nombre && (
        <p className="formulario__exito" role="status">
          Listo: se descargó {resultado.nombre}.
        </p>
      )}
      {resultado?.error && <MensajeError error={resultado.error} onReintentar={exportar} />}
    </section>
  )
}

export default ExportarExcel
