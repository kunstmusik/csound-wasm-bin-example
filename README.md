# Csound WASM Bin Example

A simple vanilla web app demonstrating how to use [@csound/wasm-bin](https://www.npmjs.com/package/@csound/wasm-bin) directly from JavaScript with the low-level Csound API.

Built with:
- Bun
- Vite
- React
- TypeScript
- @csound/wasm-bin

## Getting Started

Install dependencies:
```bash
bun install
```

Start the development server:
```bash
bun run dev
```

The app will be available at http://localhost:5173/

## Usage

This example demonstrates direct usage of the Csound WASM binary:

1. **Load WASM** - Fetches and instantiates the Csound WASM module
2. **csoundCreateWasi()** - Creates a Csound instance
3. **csoundCompileOrc()** - Compiles orchestra code
4. **csoundSetOption()** - Sets Csound options
5. **csoundStartWasi()** - Starts the Csound instance
6. **csoundReadScore()** - Reads score events
7. **Loop 20 iterations** - Calls csoundPerformKsmpsWasi() 20 times
8. **csoundGetSpout()** - Retrieves audio output buffer after each iteration
9. **csoundDestroy()** - Destroys the Csound instance

Click the "Run Example" button to see the full workflow in action. The app will:
- Load the Csound WASM binary
- Create a Csound instance
- Compile a simple orchestra (sine wave oscillator)
- Start performance
- Run 20 iterations of performance
- Collect audio samples from the output buffer
- Display the results

## API Functions Used

- `csoundCreateWasi()` - Create Csound instance
- `csoundSetOption()` - Set Csound command-line options
- `csoundCompileOrc()` - Compile orchestra code
- `csoundStartWasi()` - Start performance
- `csoundReadScore()` - Load score events
- `csoundPerformKsmpsWasi()` - Perform one ksmps
- `csoundGetSpout()` - Get output buffer pointer
- `csoundGetKsmps()` - Get ksmps value
- `csoundGetNchnls()` - Get number of channels
- `csoundDestroy()` - Destroy instance

## Building for Production

```bash
bun run build
```

The build output will be in the `dist` directory.
