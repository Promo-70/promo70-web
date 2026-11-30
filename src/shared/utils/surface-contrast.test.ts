import { afterEach, describe, expect, it } from 'vitest'
import {
  detectDarkSurfaceAtPoint,
  isDarkBackgroundColor,
  isDarkBackgroundImage,
  parseRgbaColor,
} from './surface-contrast'

describe('surface-contrast', () => {
  const originalElementsFromPoint = document.elementsFromPoint

  afterEach(() => {
    document.elementsFromPoint = originalElementsFromPoint
    document.body.innerHTML = ''
  })

  it('interpreta sintaxis rgb clásica, rgba con alfa y sintaxis moderna con barra', () => {
    expect(parseRgbaColor('rgb(10, 10, 10)')).toEqual({
      r: 10,
      g: 10,
      b: 10,
      a: 1,
    })
    expect(parseRgbaColor('rgba(0, 0, 0, 0)')).toEqual({
      r: 0,
      g: 0,
      b: 0,
      a: 0,
    })
    expect(parseRgbaColor('rgb(107 15 26 / 90%)')).toEqual({
      r: 107,
      g: 15,
      b: 26,
      a: 0.9,
    })
    expect(parseRgbaColor('transparent')).toBeNull()
    expect(parseRgbaColor('not-a-color')).toBeNull()
  })

  it('detecta si un backgroundColor computado es oscuro, claro o transparente', () => {
    expect(isDarkBackgroundColor('rgb(10, 10, 10)')).toBe(true)
    expect(isDarkBackgroundColor('rgb(107, 15, 26)')).toBe(true)
    expect(isDarkBackgroundColor('rgb(255, 255, 255)')).toBe(false)
    expect(isDarkBackgroundColor('rgba(0, 0, 0, 0)')).toBeNull()
  })

  it('evalúa si un backgroundImage degradado es oscuro o claro', () => {
    expect(
      isDarkBackgroundImage(
        'linear-gradient(to bottom right, rgb(107, 15, 26), rgb(0, 122, 147))',
      ),
    ).toBe(true)
    expect(
      isDarkBackgroundImage(
        'linear-gradient(to top, rgba(10, 10, 10, 0.92), rgba(10, 10, 10, 0.62))',
      ),
    ).toBe(true)
    expect(
      isDarkBackgroundImage(
        'linear-gradient(135deg, rgb(255, 255, 255), rgb(245, 247, 250))',
      ),
    ).toBe(false)
    expect(isDarkBackgroundImage('none')).toBeNull()
  })

  it('ignora nodos dentro del botón flotante, respeta data-kary-surface y detecta el fondo bajo capas transparentes', () => {
    const floatingRoot = document.createElement('div')
    const floatingChild = document.createElement('span')
    floatingChild.style.backgroundColor = 'rgb(255, 255, 255)'
    floatingRoot.appendChild(floatingChild)

    const transparentOverlay = document.createElement('div')
    transparentOverlay.style.backgroundColor = 'rgba(0, 0, 0, 0)'

    const darkSection = document.createElement('section')
    darkSection.style.backgroundColor = 'rgb(10, 10, 10)'

    const lightSection = document.createElement('section')
    lightSection.style.backgroundColor = 'rgb(255, 255, 255)'

    const explicitDarkSection = document.createElement('section')
    explicitDarkSection.style.backgroundColor = 'rgb(255, 255, 255)'
    explicitDarkSection.setAttribute('data-kary-surface', 'dark')

    document.body.append(
      floatingRoot,
      transparentOverlay,
      darkSection,
      lightSection,
      explicitDarkSection,
    )

    document.elementsFromPoint = () => [
      floatingChild,
      floatingRoot,
      transparentOverlay,
      darkSection,
    ]
    expect(detectDarkSurfaceAtPoint(100, 100, floatingRoot)).toBe(true)

    document.elementsFromPoint = () => [
      floatingChild,
      transparentOverlay,
      lightSection,
    ]
    expect(detectDarkSurfaceAtPoint(100, 100, floatingRoot)).toBe(false)

    document.elementsFromPoint = () => [floatingChild, explicitDarkSection]
    expect(detectDarkSurfaceAtPoint(100, 100, floatingRoot)).toBe(true)
  })
})
