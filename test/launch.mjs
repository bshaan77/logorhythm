// Record default-app calls without opening any apps during tests.
import cp from 'node:child_process'
import { syncBuiltinESMExports } from 'node:module'
cp.execFile = (command, args, done) => {
  console.log(JSON.stringify({ command, args }))
  done(null)
}
syncBuiltinESMExports()
