// Local-only test world. Never used in the deployed container.
process.env.HOST='127.0.0.1'
process.env.ADMIN_EMAIL='owner@example.test'
process.env.ADMIN_NAME='大淇'
process.env.DATA_DIR='./dev-data'
const flag=process.argv.indexOf('--port')
if(flag>=0)process.env.PORT=process.argv[flag+1]
process.env.PORT ||= '4173'
await import('./server.js')
