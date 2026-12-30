// Set a new password for an existing account, typed in the terminal and not shown.
//
// Usage: npm run set-password -- someone@example.com
//
// It changes the database that DATABASE_URL points to.

import { db } from '../src/lib/db'
import { describePasswordProblem, setPassword } from '../src/lib/setPassword'

/** Read one line, showing a star for each character typed or pasted. */
function askHidden(question: string): Promise<string> {
  const { stdin, stdout } = process
  stdout.write(question)
  return new Promise((resolve) => {
    let text = ''
    const onData = (chunk: string) => {
      // Drop arrow keys and the markers some terminals put around pasted text.
      for (const char of chunk.replace(/\x1b\[[0-9;?]*[A-Za-z~]/g, '')) {
        if (char === '\u0003') process.exit(1) // Ctrl+C
        if (char === '\r' || char === '\n') {
          stdin.off('data', onData)
          stdin.setRawMode(false)
          stdin.pause()
          stdout.write('\n')
          return resolve(text)
        }
        if (char === '\b' || char === '\u007f') {
          if (text) stdout.write('\b \b')
          text = text.slice(0, -1)
        } else if (char >= ' ') {
          text += char
          stdout.write('*')
        }
      }
    }
    stdin.setRawMode(true)
    stdin.setEncoding('utf8')
    stdin.on('data', onData)
    stdin.resume()
  })
}

async function main() {
  const email = process.argv[2]?.trim()
  if (!email) throw new Error('Say which account: npm run set-password -- someone@example.com')
  if (!process.stdin.isTTY) throw new Error('Run this in a terminal, so the password can be typed.')

  console.log(`\n  New FileVerse password for ${email}`)
  for (;;) {
    const password = await askHidden('  Type the new password, then press Enter: ')
    const problem = describePasswordProblem(password)
    if (problem) {
      console.log(`  ${problem} Try again.\n`)
      continue
    }
    if (password !== (await askHidden('  Type it once more, then press Enter:     '))) {
      console.log('  The two did not match. Try again.\n')
      continue
    }
    const account = await setPassword(email, password)
    console.log(`  Done. ${account.email} (${account.role}) can sign in with the new password.\n`)
    return
  }
}

main()
  .catch((error) => {
    console.error(`\n  ${error instanceof Error ? error.message : error}\n`)
    process.exitCode = 1
  })
  .finally(() => db.$disconnect())
