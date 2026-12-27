// WORLD WAR 4: THE WAR — WebGPU particle layer (real GPU compute + render).
// Drives src/shaders/particles_compute.wgsl (weather fall/sway, mud-spray
// ballistics) and particles_render.wgsl (instanced velocity-aligned quads)
// on an overlay canvas above the Canvas2D tactical view. Rain streaks fly
// along their velocity, snow sways, and vehicle/pulse bursts kick mud clods
// on the GPU. If WebGPU is unavailable (older browser / no adapter), this
// disables itself silently and the Canvas2D weather particles take over —
// gameplay never depends on the GPU layer.

const TOTAL = 4096;
const WEATHER_N = 3072;
const WEATHER_KIND = { rain: 0, snow: 1, storm: 2, fog: 3, clear: 3 };

export class GpuParticles {
  constructor() {
    this.ready = false;
    this.failed = false;
    this.kind = 3;        // fog/clear = no visible weather particles
    this.intensity = 0;   // 0..1
    this.windX = 0;
    this.burstTimer = 0;
    this.burstX = 0;
    this.burstY = 0;
    this.time = 0;
  }

  async init(canvas) {
    if (this.ready || this.failed) return this.ready;
    try {
      if (!navigator.gpu) throw new Error("WebGPU not available");
      const adapter = await navigator.gpu.requestAdapter();
      if (!adapter) throw new Error("No WebGPU adapter");
      const device = await adapter.requestDevice();
      device.lost.then(() => { this.ready = false; this.failed = true; canvas.style.display = "none"; });
      const ctx = canvas.getContext("webgpu");
      if (!ctx) throw new Error("No webgpu canvas context");
      const format = navigator.gpu.getPreferredCanvasFormat();
      ctx.configure({ device, format, alphaMode: "premultiplied" });

      const [computeSrc, renderSrc] = await Promise.all([
        fetch(new URL("./shaders/particles_compute.wgsl", import.meta.url)).then((r) => r.text()),
        fetch(new URL("./shaders/particles_render.wgsl", import.meta.url)).then((r) => r.text()),
      ]);

      // Particle storage: weather section pre-seeded across the screen,
      // spray section parked dead (life 0) until bursts wake it.
      const init = new Float32Array(TOTAL * 8);
      for (let i = 0; i < TOTAL; i++) {
        const o = i * 8;
        init[o] = Math.random() * 960;
        init[o + 1] = Math.random() * 540;
        if (i < WEATHER_N) {
          init[o + 2] = -40; init[o + 3] = 500 + Math.random() * 400;
          init[o + 4] = Math.random() * 3; init[o + 5] = 0; init[o + 6] = Math.random() * 100;
        } else {
          init[o + 4] = 0; init[o + 5] = 2; init[o + 6] = Math.random() * 100;
        }
      }
      const storage = device.createBuffer({
        size: init.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
        mappedAtCreation: true,
      });
      new Float32Array(storage.getMappedRange()).set(init);
      storage.unmap();

      const uniforms = device.createBuffer({ size: 40, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
      const computeModule = device.createShaderModule({ code: computeSrc, label: "ww4-particles-compute" });
      const renderModule = device.createShaderModule({ code: renderSrc, label: "ww4-particles-render" });
      const computePipeline = await device.createComputePipelineAsync({
        layout: "auto", compute: { module: computeModule, entryPoint: "main" },
      });
      const renderPipeline = await device.createRenderPipelineAsync({
        layout: "auto",
        vertex: { module: renderModule, entryPoint: "vs" },
        fragment: { module: renderModule, entryPoint: "fs", targets: [{ format }] },
        primitive: { topology: "triangle-list" },
      });
      const entries = [
        { binding: 0, resource: { buffer: storage } },
        { binding: 1, resource: { buffer: uniforms } },
      ];
      this.computeBind = device.createBindGroup({ layout: computePipeline.getBindGroupLayout(0), entries });
      this.renderBind = device.createBindGroup({ layout: renderPipeline.getBindGroupLayout(0), entries });
      Object.assign(this, { device, ctx, format, uniforms, computePipeline, renderPipeline, canvas });
      this.ready = true;
      canvas.style.display = "";
      return true;
    } catch (err) {
      // Fallback path: Canvas2D particles in app.js already cover this.
      this.failed = true;
      canvas.style.display = "none";
      return false;
    }
  }

  setWeather(kindName, intensity, windX) {
    this.kind = WEATHER_KIND[kindName] ?? 3;
    this.intensity = Math.max(0, Math.min(1, intensity));
    this.windX = windX || 0;
    if (this.canvas) this.canvas.style.display = this.intensity > 0.02 || this.burstTimer > 0 ? "" : "none";
  }

  burst(x, y) {
    this.burstTimer = 0.4;
    this.burstX = x; this.burstY = y;
    if (this.canvas) this.canvas.style.display = "";
  }

  frame(dt) {
    if (!this.ready) return;
    const { device, ctx, canvas } = this;
    // Match backing store to CSS size (capped DPR keeps fill-rate sane).
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const w = Math.max(2, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(2, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }

    this.time += dt;
    this.burstTimer = Math.max(0, this.burstTimer - dt);
    const u = new Float32Array(10);
    u[0] = Math.min(0.05, dt); u[1] = this.time; u[2] = this.kind;
    u[3] = this.windX; u[4] = 0; u[5] = TOTAL;
    u[6] = this.burstX; u[7] = this.burstY; u[8] = this.burstTimer > 0 ? 1 : 0; u[9] = 0;
    device.queue.writeBuffer(this.uniforms, 0, u);

    const weatherDraw = this.kind >= 3 ? 0 : Math.floor(WEATHER_N * this.intensity);
    const sprayDraw = this.burstTimer > 0 ? TOTAL - WEATHER_N : 0;
    if (weatherDraw === 0 && sprayDraw === 0) { if (this.canvas.style.display !== "none" && !this.burstTimer) this.canvas.style.display = "none"; return; }
    if (this.canvas.style.display === "none") this.canvas.style.display = "";

    const encoder = device.createCommandEncoder();
    const cp = encoder.beginComputePass();
    cp.setPipeline(this.computePipeline);
    cp.setBindGroup(0, this.computeBind);
    cp.dispatchWorkgroups(Math.ceil(TOTAL / 256));
    cp.end();
    // One instanced draw for the whole buffer: dead particles (life<=0 —
    // fog weather, idle spray) collapse to degenerate quads in the vertex
    // shader, so fog/clear and spray-only frames stay correct.
    const view = ctx.getCurrentTexture().createView();
    const rp = encoder.beginRenderPass({
      colorAttachments: [{
        view, loadOp: "clear", storeOp: "store",
        clearValue: { r: 0, g: 0, b: 0, a: 0 },
      }],
    });
    rp.setPipeline(this.renderPipeline);
    rp.setBindGroup(0, this.renderBind);
    rp.draw(6, TOTAL);
    rp.end();
    device.queue.submit([encoder.finish()]);
  }
}
