import {readFileSync} from 'node:fs'
import {expect,it} from 'vitest'
it('keeps the rendered explorer disconnected with no credential or network configuration',()=>{
 for(const name of ['market-overview.tsx','market.ts','investments.tsx']){
  const source=readFileSync(new URL('./'+name,import.meta.url),'utf8')
  expect(source).not.toMatch(/import\.meta\.env|process\.env|localStorage|sessionStorage|apikey|API_KEY|fetch\(/)
 }
 const view=readFileSync(new URL('./market-overview.tsx',import.meta.url),'utf8')
 expect(view).toContain('Not connected')
 expect(view).not.toContain('new MarketCache')
})
