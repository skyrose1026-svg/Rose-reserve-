import {readFileSync} from 'node:fs'
import {expect,it} from 'vitest'

it('keeps market data utilities out of the rendered portfolio',()=>{
 for(const name of ['main.tsx','investments.tsx']){
  const source=readFileSync(new URL('./'+name,import.meta.url),'utf8')
  expect(source).not.toMatch(/from ['"]\.\/market|MarketExplorer|MarketOverview|new MarketCache|fetch\(/)
 }
})
