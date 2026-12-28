import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const source=readFileSync(new URL('../web/cinema-ui.js',import.meta.url),'utf8')
const app=readFileSync(new URL('../web/app.js',import.meta.url),'utf8')
const escapeLine=app.split('\n').find(s=>s.startsWith('const esc='))
const md=vm.runInNewContext(escapeLine+'\n'+source+'\nrenderCinemaMarkdown',{URL,document:{addEventListener(){}}})
test('headings, paragraphs, ordered/unordered lists and historical plain text',()=>{
 assert.equal(md('## 标题\n**摘要**\n- **重点**\n- 普通\n3. **第三**\n4. 第四'),'<h3>标题</h3><p><strong>摘要</strong></p><ul><li><strong>重点</strong></li><li>普通</li></ul><ol start="3"><li><strong>第三</strong></li><li>第四</li></ol>')
 assert.equal(md('甲\r\n乙\r\n\r\n普通 & 文字'),'<p>甲<br>乙</p><p>普通 &amp; 文字</p>')
})
test('GFM simple table aligns columns, renders bold/link and escaped pipes',()=>{
 const html=md('| 名称 | 说明 | 值 |\n| :--- | :---: | ---: |\n| **项目** | [官网](https://example.org/a?x=1&y=2) | 2\\|3 |')
 assert.match(html,/<div class="md-table-scroll"[^>]*><table><thead>/)
 assert.match(html,/<td class="md-align-left"><strong>项目<\/strong><\/td>/)
 assert.match(html,/<td class="md-align-center"><a href="https:\/\/example.org\/a\?x=1&amp;y=2" target="_blank" rel="noopener noreferrer">官网<\/a>/)
 assert.match(html,/<td class="md-align-right">2\|3<\/td>/)
})
test('all user HTML escaped and only safe absolute HTTP(S) href accepted',()=>{
 const html=md('## <script>alert(1)</script>\n- **<img src=x onerror=alert(1)>**\n| x | y |\n| --- | --- |\n| [bad](javascript:alert(1)) | <svg onload=alert(1)> |\n\n[x](data:text/html,foo) [x](//evil.test) [x](https://example.org/"onerror="x) [x](https://a@b.test) [ok](https://example.org)')
 assert.doesNotMatch(html,/<(?:script|img|svg)\b|href="(?:javascript|data|\/\/)|onerror="/i)
 assert.match(html,/&lt;script&gt;/)
 assert.equal((html.match(/<a href=/g)||[]).length,1)
 assert.match(html,/href="https:\/\/example.org"/)
 assert.match(md('[&lt;](https://example.org/?a=&quot;)'),/&amp;lt;/)
})
test('one renderer for detail across all types; table scroll CSS is local',()=>{
 assert.equal((source.match(/renderCinemaMarkdown\(c\.body\)/g)||[]).length,1)
 const css=readFileSync(new URL('../web/cinema.css',import.meta.url),'utf8')
 assert.match(css,/\.article-text \.md-table-scroll\{[^}]*overflow-x:auto/)
})
