import { theme } from 'antd'

export const amoledAlgorithm: typeof theme.darkAlgorithm = (seed, tokens) => ({
  ...theme.darkAlgorithm(seed, tokens),
  colorBgLayout: '#000000',
  colorBgContainer: '#000000',
  colorBgElevated: '#000000'
})
