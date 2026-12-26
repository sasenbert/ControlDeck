import { theme } from 'antd'

export const graphiteAlgorithm: typeof theme.darkAlgorithm = (seed, tokens) => ({
  ...theme.darkAlgorithm(seed, tokens),
  colorBgLayout: '#242528',
  colorBgContainer: '#383a3e',
  colorBgElevated: '#3b3d41',
  colorBorder: '#595b60',
  colorBorderSecondary: 'rgba(255,255,255,.11)',
  colorTextSecondary: '#c4c6cb',
  colorTextPlaceholder: '#aeb0b6',
  colorPrimary: seed.colorPrimary,
  colorPrimaryHover: 'color-mix(in srgb, ' + seed.colorPrimary + ' 84%, white)',
  colorPrimaryActive: 'color-mix(in srgb, ' + seed.colorPrimary + ' 84%, black)'
})
