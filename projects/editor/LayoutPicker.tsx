import { useState } from 'react'
import { Button, Flex, InputNumber, Popover } from 'antd'
import { send, t, type Deck } from './bridge'
import { Icon } from './Icon'

export function LayoutPicker({deck}: {deck: Deck}) {
  const [open, setOpen] = useState(false)
  const [total, setTotal] = useState<number | null>(deck.tileCount)
  const [capacity, setCapacity] = useState<number | null>(deck.tilesPerScreen)
  const [width, setWidth] = useState(deck.columns)
  const size = capacity ?? 0
  const valid = size >= 1 && size <= 60
  const columns = valid ? Math.min(size, Math.max(Math.ceil(size / 6), width)) : width
  const rows = valid ? Math.ceil(size / columns) : 1
  const ready = valid && total !== null && total >= 1 && total <= deck.maxTiles
  function resize(cols: number, rows: number) {
    setCapacity(cols * rows)
    setWidth(cols)
  }
  return <Popover trigger="click" placement="bottomRight" open={open} onOpenChange={visible => {
    if (visible) {
      setTotal(deck.tileCount)
      setCapacity(deck.tilesPerScreen)
      setWidth(deck.columns)
    }
    setOpen(visible)
  }} title={t('deck.layout')} content={
    <form className="layout-picker" onSubmit={event => {
      event.preventDefault()
      if (!ready) return
      send('resize', {pageId: deck.pageId, total, capacity, columns})
      setOpen(false)
    }}>
      <Flex gap={6}>
        {[[4,2],[5,3],[6,3],[8,4]].map(([x,y]) =>
          <Button key={x} type={x === columns && x*y === size ? 'primary' : 'default'}
            onClick={() => resize(x,y)}>{x} × {y}</Button>)}
      </Flex>
      <label>{t('deck.tileCount')}<InputNumber min={1} max={deck.maxTiles} precision={0} value={total} onChange={setTotal}/></label>
      <label>{t('deck.perScreen')}<InputNumber min={1} max={60} precision={0} value={capacity} onChange={setCapacity}/></label>
      <label>{t('deck.columns')}<InputNumber min={1} max={10} precision={0} value={columns}
        onChange={value => value && resize(value,rows)}/></label>
      <label>{t('deck.rows')}<InputNumber min={1} max={6} precision={0} value={rows}
        onChange={value => value && resize(columns,value)}/></label>
      {ready && t('deck.layoutSummary').replace('{0}',String(columns)).replace('{1}',String(rows))
        .replace('{2}',String(Math.ceil(total/size)))}
      <Flex justify="end" gap={8}>
        <Button onClick={() => setOpen(false)}>{t('app.cancel')}</Button>
        <Button type="primary" htmlType="submit" disabled={!ready}>{t('app.apply')}</Button>
      </Flex>
    </form>}>
    <Button className="layout-trigger" title={t('deck.layout')} icon={<Icon name="Grid"/>}>{deck.tileCountLabel}</Button>
  </Popover>
}
