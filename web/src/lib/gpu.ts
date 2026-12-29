// كرت الشاشة: المشاهد الحية بس للجهاز اللي يرسمها بنفسه. المتصفح اللي يرسم بالمعالج يخنق الصفحة، فيشوف صورة
let known: boolean | undefined;

export function gpu(): boolean {
  if (known === undefined) {
    const g = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    /* وأكو متصفحات تنطي WebGL وهي ترسم بالمعالج، ينعرفون من الاسم */
    const x = g?.getExtension('WEBGL_debug_renderer_info');
    known = !!g && !(x && /swiftshader|llvmpipe|software|basic render/i.test(String(g.getParameter(x.UNMASKED_RENDERER_WEBGL))));
    g?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return known;
}
