import { useState } from 'react'
import heroImg from './assets/hero.png'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'

export function App() {
  const [count, setCount] = useState<number>(0)

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col items-center justify-center gap-8 px-4 py-12 text-center font-sans">
      <div className="flex items-center justify-center gap-6">
        <img src={heroImg} width={120} height={126} alt="" className="rounded-lg" />
        <img src={reactLogo} alt="React logo" className="h-12 w-12" />
        <img src={viteLogo} alt="Vite logo" className="h-12 w-12" />
      </div>

      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-brand-black dark:text-brand-white">
          Get started
        </h1>
        <p className="text-sm text-brand-silver">
          Edita <code>src/App.tsx</code> para comenzar con Karsys Motriz.
        </p>
      </div>

      <button
        type="button"
        onClick={() => setCount((prev) => prev + 1)}
        className="rounded-md bg-brand-primary px-5 py-2.5 text-sm font-semibold text-brand-white transition-colors hover:bg-brand-primary-hover"
      >
        Count is {count}
      </button>
    </main>
  )
}

export default App
