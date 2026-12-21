// Utilitários dos scripts de ambiente. Só usa o Node (os scripts do harness
// dependem apenas de Docker, Git e Node; nada de python, md5sum ou curl).
//
//   node scripts/util.mjs free-port <porta>      primeira porta livre a partir de <porta>
//   node scripts/util.mjs hash <texto>           8 primeiros hex do md5 de <texto>
//   node scripts/util.mjs wait-http <url> [n]    espera a URL responder 2xx (n tentativas de 2 s)
import crypto from 'node:crypto'
import net from 'node:net'

const [cmd, ...args] = process.argv.slice(2)

function canListen(port, host) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(false))
    server.listen({ port, host, exclusive: true }, () => server.close(() => resolve(true)))
  })
}

async function freePort(start) {
  for (let port = start; port < 65535; port += 1) {
    // o Docker publica em 0.0.0.0; confere também o loopback
    if ((await canListen(port, '0.0.0.0')) && (await canListen(port, '127.0.0.1'))) return port
  }
  throw new Error(`nenhuma porta livre a partir de ${start}`)
}

async function waitHttp(url, tries) {
  for (let i = 0; i < tries; i += 1) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(3000) })
      if (res.ok) return true
    } catch {
      // ainda subindo
    }
    await new Promise((r) => setTimeout(r, 2000))
  }
  return false
}

if (cmd === 'free-port') {
  console.log(await freePort(Number(args[0])))
} else if (cmd === 'hash') {
  console.log(crypto.createHash('md5').update(args[0] ?? '').digest('hex').slice(0, 8))
} else if (cmd === 'wait-http') {
  process.exit((await waitHttp(args[0], Number(args[1] ?? 60))) ? 0 : 1)
} else {
  console.error('uso: node scripts/util.mjs free-port <porta> | hash <texto> | wait-http <url> [tentativas]')
  process.exit(2)
}
