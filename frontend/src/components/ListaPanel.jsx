import { POR_PAGINA } from '../api/admin.js'
import AvisoAccion from './AvisoAccion.jsx'
import Cargando from './Cargando.jsx'
import MensajeError from './MensajeError.jsx'
import Paginacion from './Paginacion.jsx'

// La parte que se repite en las cuatro pestañas del panel (RF-13, RF-15, RF-16): el aviso de la
// última acción, "Cargando…", el error con Reintentar, el mensaje de lista vacía, la lista y la
// paginación. Cada pestaña pone sus filtros arriba y dice cómo se dibuja una tarjeta.
// - lista: lo que devuelve useListaAdmin.
// - tarjeta: función que recibe un elemento y devuelve su tarjeta.
function ListaPanel({ lista, textoCargando, textoVacio, tarjeta }) {
  const { elementos, cargando, error, aviso } = lista

  return (
    <>
      {aviso && <AvisoAccion aviso={aviso} />}
      {cargando && elementos.length === 0 && !error && <Cargando className="agenda__aviso" texto={textoCargando} />}
      {error && <MensajeError className="agenda__aviso" error={error} onReintentar={lista.recargar} />}
      {!cargando && !error && elementos.length === 0 && (
        <p className="agenda__aviso" role="status">
          {textoVacio}
        </p>
      )}

      {elementos.length > 0 && (
        <ul className="moderacion__lista">
          {elementos.map((elemento) => (
            <li key={elemento.id}>{tarjeta(elemento)}</li>
          ))}
        </ul>
      )}

      <Paginacion pagina={lista.pagina} total={lista.total} porPagina={POR_PAGINA} onCambiar={lista.irAPagina} />
    </>
  )
}

export default ListaPanel
