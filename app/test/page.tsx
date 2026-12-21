import TracingPaperPanel from '@/components/TracingPaperPanel'

export const metadata = {
  title: 'Test — Tracing paper panel',
}

export default function TestPage() {
  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-[linear-gradient(180deg,#090909_0%,#090909_40%,#f3f3f3_100%)]">
      <section className="relative mx-auto flex min-h-screen max-w-[1328px] items-center px-6">
        <div className="relative z-0 max-w-[760px]">
          <p className="mb-6 text-[13px] text-[#afafaf]">Samy Ayoub Fawaz · Paris</p>
          <h1 className="text-[80px] font-medium leading-none tracking-[-0.056em] text-white">
            Product engineer for <span className="font-light text-[#ff8c00]">industrial</span> tech.
          </h1>
          <p className="mt-7 max-w-[560px] text-[18px] font-light leading-[1.45] text-[#afafaf]">
            I build software that doesn’t stop at the screen: it drives machines, chips and sensors.
          </p>
        </div>

        <TracingPaperPanel
          className="absolute right-[300px] top-1/2 z-10 w-[520px] -translate-y-1/2"
          rotateX={6}
          rotateY={-22}
          opacity={0.3}
          blur={6}
        >
          <div className="h-[600px] p-10">
            <p className="text-[12px] text-[#0a0a0c]/60">standard +</p>
            <p className="mt-3 max-w-[360px] text-[28px] leading-[1.05] tracking-[-0.03em] text-[#0a0a0c]">
              Order to printer, automated.
            </p>
          </div>
        </TracingPaperPanel>
      </section>
    </main>
  )
}
