import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { exportarExcel, obtenerReportesAdmin } from '../api/admin.js'
import { obtenerSesion } from '../api/auth.js'
import Admin from '../pages/Admin.jsx'
import { ANA, mostrarConSesion } from '../test/conSesion.jsx'

vi.mock('../api/auth.js', () => ({ obtenerSesion: vi.fn() }))
vi.mock('../api/admin.js', () => ({
  POR_PAGINA: 20,
  obtenerResumenAdmin: vi.fn(() => Promise.resolve({})),
  obtenerReportesAdmin: vi.fn(),
  exportarExcel: vi.fn(),
}))

const ADMIN = { ...ANA, id: 1, nombre: 'Nacho', rol: 'admin' }
const ARCHIVO = new Blob(['planilla'])
const NOMBRE = 'TucuMaps-exportacion-2026-12-03.xlsx'

let clic

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(obtenerSesion).mockResolvedValue(ADMIN)
  vi.mocked(obtenerReportesAdmin).mockResolvedValue({ datos: [], pagina: 1, por_pagina: 20, total: 0 })
  vi.mocked(exportarExcel).mockResolvedValue({ archivo: ARCHIVO, nombre: NOMBRE })
  // jsdom no baja archivos: se mira qué enlace se tocó.
  URL.createObjectURL = vi.fn(() => 'blob:planilla')
  URL.revokeObjectURL = vi.fn()
  clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
})

afterEach(() => {
  clic.mockRestore()
})

async function mostrar() {
  mostrarConSesion('/admin', <Admin />)
  return screen.findByRole('button', { name: 'Exportar a Excel' })
}

describe('Exportar a Excel (RF-26)', () => {
  it('por defecto pide las tres hojas sin fechas y baja el archivo con el nombre del servidor', async () => {
    fireEvent.click(await mostrar())

    expect(await screen.findByText(`Listo: se descargó ${NOMBRE}.`)).toHaveAttribute('role', 'status')
    expect(exportarExcel).toHaveBeenCalledWith({ hojas: [], desde: '', hasta: '' })
    expect(URL.createObjectURL).toHaveBeenCalledWith(ARCHIVO)
    expect(clic).toHaveBeenCalledTimes(1)
    expect(clic.mock.contexts[0].download).toBe(NOMBRE)
    expect(clic.mock.contexts[0].href).toBe('blob:planilla')
  })

  it('mientras se genera dice "Generando…" y no se puede volver a tocar', async () => {
    let terminar
    vi.mocked(exportarExcel).mockReturnValue(new Promise((resolver) => (terminar = resolver)))
    fireEvent.click(await mostrar())

    const boton = screen.getByRole('button', { name: 'Generando…' })
    expect(boton).toBeDisabled()
    fireEvent.click(boton)
    expect(exportarExcel).toHaveBeenCalledTimes(1)

    terminar({ archivo: ARCHIVO, nombre: null })
    expect(await screen.findByText('Listo: se descargó TucuMaps-exportacion.xlsx.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Exportar a Excel' })).toBeEnabled()
  })

  it('manda solo las hojas elegidas y el período', async () => {
    const boton = await mostrar()
    fireEvent.click(screen.getByLabelText('Lugares'))
    fireEvent.change(screen.getByLabelText('Período desde'), { target: { value: '2026-11-01' } })
    fireEvent.change(screen.getByLabelText('Período hasta'), { target: { value: '2026-11-30' } })
    fireEvent.click(boton)

    await waitFor(() =>
      expect(exportarExcel).toHaveBeenCalledWith({
        hojas: ['reportes', 'eventos'],
        desde: '2026-11-01',
        hasta: '2026-11-30',
      }),
    )
  })

  it('sin ninguna hoja o con "Hasta" antes de "Desde" no deja exportar', async () => {
    const boton = await mostrar()
    for (const hoja of ['Lugares', 'Reportes de seguridad', 'Eventos']) fireEvent.click(screen.getByLabelText(hoja))
    expect(boton).toBeDisabled()
    expect(screen.getByText('Elegí al menos una hoja para exportar.')).toBeInTheDocument()

    fireEvent.click(screen.getByLabelText('Eventos'))
    expect(boton).toBeEnabled()
    fireEvent.change(screen.getByLabelText('Período desde'), { target: { value: '2026-11-30' } })
    fireEvent.change(screen.getByLabelText('Período hasta'), { target: { value: '2026-11-01' } })
    expect(boton).toBeDisabled()
    expect(screen.getByText('El final del período no puede ser anterior al comienzo.')).toBeInTheDocument()
  })

  it('un error de la API (429) muestra su mensaje y no baja nada', async () => {
    vi.mocked(exportarExcel).mockRejectedValue({
      codigo: 'DEMASIADOS_INTENTOS',
      mensaje: 'Hiciste muchas exportaciones seguidas. Probá de nuevo en unos minutos.',
    })
    fireEvent.click(await mostrar())

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Hiciste muchas exportaciones seguidas. Probá de nuevo en unos minutos.',
    )
    expect(clic).not.toHaveBeenCalled()
  })

  it('si la sesión se cerró (401), lleva al login', async () => {
    vi.mocked(exportarExcel).mockRejectedValue({ codigo: 'NO_AUTENTICADO', mensaje: 'Iniciá sesión.' })
    fireEvent.click(await mostrar())

    expect(await screen.findByText('pantalla del login')).toBeInTheDocument()
  })
})
