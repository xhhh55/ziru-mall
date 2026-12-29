// أدوات مشتركة للمجسمات: لمبة تضوي من جوّا، وتنظيف الذاكرة بعد الإغلاق
import { Mesh, type Material, type Object3D, type Texture } from 'three';

/** الشمسية واللمبة تضوي من جوّا، والمعدن يبقى مثل ما هو */
export const glow = (m: Material): void => {
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.0, 0.63, 0.32) * 1.7 * smoothstep(0.35, 0.62, dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)));',
    );
  };
};

/** كل شكل وخامة وصورة تنزل من ذاكرة الكرت */
export function free(root: Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    for (const m of [o.material].flat() as Material[]) {
      for (const v of Object.values(m)) if (v && typeof v === 'object' && 'isTexture' in v) (v as Texture).dispose();
      m.dispose();
    }
  });
}
