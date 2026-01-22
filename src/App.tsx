import { useState } from 'react'
import './App.css'

const WASM_URL = '/csound.wasm'

interface CsoundInstance {
  csound: any
  exports: any
  memory: WebAssembly.Memory
}

function App() {
  const [messages, setMessages] = useState<string[]>([])
  const [outputBuffer, setOutputBuffer] = useState<number[]>([])
  const [isRunning, setIsRunning] = useState(false)

  const addMessage = (msg: string) => {
    setMessages(prev => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`])
  }

  const createWasiStubs = (memory: WebAssembly.Memory) => {
    const args = ['']
    const envVars: string[] = []
    const argsData = new Uint8Array(1024)
    const envData = new Uint8Array(1024)

    const writeString = (str: string, buffer: Uint8Array, offset: number) => {
      const encoder = new TextEncoder()
      const bytes = encoder.encode(str)
      buffer.set(bytes, offset)
      buffer[offset + bytes.length] = 0
      return bytes.length + 1
    }

    let currentOffset = 4 + args.length * 4
    let envOffset = currentOffset

    args.forEach((arg, i) => {
      const len = writeString(arg, argsData, currentOffset)
      const view = new DataView(argsData.buffer)
      view.setUint32(i * 4, currentOffset, true)
      currentOffset += len
    })

    envVars.forEach((envVar, i) => {
      const len = writeString(envVar, envData, envOffset)
      const view = new DataView(envData.buffer)
      view.setUint32(i * 4, envOffset, true)
      envOffset += len
    })

    const errnoMap = {
      SUCCESS: 0,
      BADF: 8,
      INVAL: 28,
      NOTSUP: 58,
      NOENT: 44,
      NOTCAPABLE: 76,
      NAMETOOLONG: 37,
      NOTDIR: 54,
      NOTEMPTY: 55,
      PERM: 30,
      ISDIR: 31
    }

    return {
      wasi_snapshot_preview1: {
        args_sizes_get: (argc: number, argvBufSize: number) => {
          const view = new DataView(memory.buffer)
          const argsSize = argsData.length
          view.setUint32(argc, args.length, true)
          view.setUint32(argvBufSize, argsSize, true)
          return errnoMap.SUCCESS
        },
        args_get: (argv: number, argvBuf: number) => {
          const output = new Uint8Array(memory.buffer, argvBuf, argsData.length)
          output.set(argsData)
          for (let i = 0; i < args.length; i++) {
            const _view = new DataView(memory.buffer)
            const strOffset = _view.getUint32(i * 4, true)
            _view.setUint32(argv + i * 4, strOffset, true)
          }
          return errnoMap.SUCCESS
        },
        environ_sizes_get: (environCount: number, environSize: number) => {
          const view = new DataView(memory.buffer)
          view.setUint32(environCount, envVars.length, true)
          view.setUint32(environSize, envData.length, true)
          return errnoMap.SUCCESS
        },
        environ_get: (environ: number, environBuf: number) => {
          if (envVars.length === 0) return errnoMap.SUCCESS
          const output = new Uint8Array(memory.buffer, environBuf, envData.length)
          output.set(envData)
          for (let i = 0; i < envVars.length; i++) {
            const view = new DataView(memory.buffer)
            const strOffset = view.getUint32(i * 4, true)
            view.setUint32(environ + i * 4, strOffset, true)
          }
          return errnoMap.SUCCESS
        },
        clock_time_get: (id: number, _precision: number, time: number) => {
          const view = new DataView(memory.buffer)
          const now = id === 0 ? BigInt(Date.now()) * 1000000n : BigInt(Math.floor(performance.now() * 1000000))
          view.setBigUint64(time, now, true)
          return errnoMap.SUCCESS
        },
        clock_res_get: (_id: number, resolution: number) => {
          const view = new DataView(memory.buffer)
          view.setBigUint64(resolution, 1000n, true)
          return errnoMap.SUCCESS
        },
        fd_write: (_fd: number, iovs: number, iovsLen: number, nwritten: number) => {
          const view = new DataView(memory.buffer)
          let totalWritten = 0
          for (let i = 0; i < iovsLen; i++) {
            const bufPtr = view.getUint32(iovs + i * 8, true)
            const bufLen = view.getUint32(iovs + i * 8 + 4, true)
            const data = new Uint8Array(memory.buffer, bufPtr, bufLen)
            const text = new TextDecoder().decode(data)
            addMessage(`stdout: ${text}`)
            totalWritten += bufLen
          }
          view.setUint32(nwritten, totalWritten, true)
          return errnoMap.SUCCESS
        },
        fd_read: () => errnoMap.BADF,
        fd_seek: () => errnoMap.BADF,
        fd_tell: (_fd: number, offset: number) => {
          const view = new DataView(memory.buffer)
          view.setBigUint64(offset, 0n, true)
          return errnoMap.SUCCESS
        },
        fd_close: () => errnoMap.SUCCESS,
        fd_fdstat_get: (_fd: number, statPtr: number) => {
          const view = new DataView(memory.buffer)
          view.setUint8(statPtr, 2)
          view.setUint8(statPtr + 1, 0)
          view.setUint16(statPtr + 2, 0, true)
          view.setUint16(statPtr + 4, 0, true)
          view.setBigUint64(statPtr + 8, 0n, true)
          view.setBigUint64(statPtr + 16, 0n, true)
          return errnoMap.SUCCESS
        },
        fd_filestat_get: () => errnoMap.BADF,
        fd_fdstat_set_flags: (_fd: number, _flags: number) => errnoMap.SUCCESS,
        fd_fdstat_set_rights: (_fd: number, _fsRightsBase: number, _fsRightsInheriting: number) => errnoMap.SUCCESS,
        fd_filestat_set_size: (_fd: number, _size: number) => errnoMap.SUCCESS,
        fd_filestat_set_times: () => errnoMap.NOTSUP,
        fd_prestat_get: (_fd: number, prestatPtr: number) => {
          const view = new DataView(memory.buffer)
          view.setUint8(prestatPtr, 0)
          view.setUint32(prestatPtr + 4, 1, true)
          return errnoMap.SUCCESS
        },
        fd_prestat_dir_name: (_fd: number, _path: number, _pathLen: number) => {
          return errnoMap.NAMETOOLONG
        },
        path_open: (_fd: number, _dirflags: number, _path: number, _pathLen: number, _oflags: number, _fsRightsBase: number, _fsRightsInheriting: number, _fdFlags: number, _openedFd: number) => errnoMap.NOENT,
        path_filestat_get: (_fd: number, _flags: number, _path: number, _pathLen: number, _buf: number) => errnoMap.NOENT,
        path_readlink: () => errnoMap.NOTSUP,
        path_rename: () => errnoMap.NOENT,
        path_unlink_file: () => errnoMap.NOENT,
        path_remove_directory: () => errnoMap.NOENT,
        path_create_directory: () => errnoMap.NOENT,
        fd_readdir: () => errnoMap.BADF,
        poll_oneoff: () => errnoMap.NOTSUP,
        proc_exit: (code: number) => {
          addMessage(`WASI proc_exit with code: ${code}`)
          throw new Error(`WASI exited with code ${code}`)
        },
        random_get: (buf: number, bufLen: number) => {
          const data = new Uint8Array(memory.buffer, buf, bufLen)
          for (let i = 0; i < bufLen; i++) {
            data[i] = Math.floor(Math.random() * 256)
          }
          return errnoMap.SUCCESS
        }
      }
    }
  }

  const loadCsound = async (): Promise<CsoundInstance> => {
    try {
      addMessage('Loading Csound WASM...')

      const response = await fetch(WASM_URL)
      const wasmBuffer = await response.arrayBuffer()

      const memory = new WebAssembly.Memory({ initial: 256, maximum: 2048 })

      const wasiStubs = createWasiStubs(memory)

      const wasmModule = await WebAssembly.instantiate(wasmBuffer, {
        wasi_snapshot_preview1: wasiStubs.wasi_snapshot_preview1,
        env: {
          memory,
          csoundWasiJsMessageCallback: (_csound: number, _attr: number, len: number, str: number) => {
            try {
              const bytes = new Uint8Array(memory.buffer, str, len)
              const message = new TextDecoder().decode(bytes)
              addMessage(`Csound: ${message}`)
            } catch (e) {
              addMessage(`Message callback error: ${e}`)
            }
          },
          printDebugCallback: (str: number, len: number) => {
            try {
              const bytes = new Uint8Array(memory.buffer, str, len)
              const message = new TextDecoder().decode(bytes)
              addMessage(`Debug: ${message}`)
            } catch (e) {
              addMessage(`Debug callback error: ${e}`)
            }
          }
        }
      })

      const instance = wasmModule.instance as any
      const exports = instance.exports as any

      if (exports._start) {
        addMessage('Calling _start()...')
        try {
          exports._start()
          addMessage('_start() completed')
        } catch (e) {
          addMessage(`_start() threw: ${e}`)
        }
      }

      const csoundPtr = exports.csoundCreateWasi()
      addMessage(`Csound instance created at ptr: ${csoundPtr}`)

      return { csound: csoundPtr, exports, memory }
    } catch (error) {
      addMessage(`Error loading Csound: ${error}`)
      throw error
    }
  }

  const runCsoundExample = async () => {
    setIsRunning(true)
    setOutputBuffer([])
    addMessage('Starting Csound example...')

    try {
      const { csound, exports, memory } = await loadCsound()

      const orc = `
        sr = 44100
        ksmps = 32
        nchnls = 2
        0dbfs = 1
        -o null

        instr 1
          kenv linen 0.5, 0.01, p3, 0.1
          aout oscil kenv, 440, 1
          outs aout, aout
        endin

        f1 0 4096 10 1
      `

      const orcCstr = exports.allocStringMem(orc.length + 1)
      const orcBytes = new TextEncoder().encode(orc)
      const wasmMemory = new Uint8Array(memory.buffer)
      wasmMemory.set(orcBytes, orcCstr)
      wasmMemory[orcCstr + orcBytes.length] = 0

      addMessage('Compiling orchestra...')
      const compileResult = exports.csoundEvalCode(csound, orcCstr)
      addMessage(`Compile result: ${compileResult}`)

      if (compileResult !== 0) {
        addMessage('Compilation failed, skipping rest of example')
        setIsRunning(false)
        return
      }

      addMessage('Setting options...')
      exports.csoundSetOption(csound, exports.allocStringMem(0))

      addMessage('Starting Csound...')
      const startResult = exports.csoundStartWasi(csound)
      addMessage(`Start result: ${startResult}`)

      addMessage('Reading score...')
      const score = 'i 1 0 2\n'
      const scoreCstr = exports.allocStringMem(score.length + 1)
      const scoreBytes = new TextEncoder().encode(score)
      wasmMemory.set(scoreBytes, scoreCstr)
      wasmMemory[scoreCstr + scoreBytes.length] = 0
      exports.csoundReadScore(csound, scoreCstr)

      addMessage('Performing 20 iterations...')
      const allSamples: number[] = []

      const ksmps = exports.csoundGetKsmps(csound)
      const sr = exports.csoundGetSr(csound)

      addMessage(`sr: ${sr}, ksmps: ${ksmps}`)

      for (let i = 0; i < 20; i++) {
        const result = exports.csoundPerformKsmpsWasi(csound)

        const spoutPtr = exports.csoundGetSpout(csound)
        const bufferSize = ksmps * 2

        const view = new Float64Array(memory.buffer, spoutPtr, bufferSize)
        const samples = Array.from(view)

        allSamples.push(...samples)
        addMessage(`Iteration ${i + 1}: perform result=${result}, samples=${bufferSize}, first sample=${samples[0]?.toFixed(6)}`)
      }

      setOutputBuffer(allSamples)
      addMessage(`Total samples collected: ${allSamples.length}`)

      addMessage('Destroying Csound instance...')
      exports.csoundDestroy(csound)
      addMessage('Csound destroyed')

      addMessage('Example complete!')
    } catch (error) {
      addMessage(`Error: ${error}`)
    } finally {
      setIsRunning(false)
    }
  }

  return (
    <div className="app">
      <h1>Csound WASM Direct API Example</h1>
      <p className="description">
        Direct usage of @csound/wasm-bin with low-level Csound API
      </p>

      <div className="controls">
        <button onClick={runCsoundExample} disabled={isRunning}>
          {isRunning ? 'Running...' : 'Run Example'}
        </button>
      </div>

      {outputBuffer.length > 0 && (
        <div className="buffer-info">
          <h3>Output Buffer Summary</h3>
          <p>Total samples: {outputBuffer.length}</p>
          <p>First 10 samples: {outputBuffer.slice(0, 10).map(v => v.toFixed(4)).join(', ')}</p>
          <p>Last 10 samples: {outputBuffer.slice(-10).map(v => v.toFixed(4)).join(', ')}</p>
        </div>
      )}

      <div className="messages">
        <h3>Messages</h3>
        <div className="message-log">
          {messages.map((msg, i) => (
            <div key={i} className="message-entry">{msg}</div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default App
