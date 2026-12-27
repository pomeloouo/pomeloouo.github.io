/* 省記憶體：PCF 陰影只用得到深度，three 預設卻多配一張同尺寸的 RGBA 彩圖，這裡改成單色 */
import { DepthTexture, LessEqualCompare, LinearFilter, RedFormat, UnsignedIntType, WebGLRenderTarget } from 'three';
export function slimShadow(light, n) {
  const s = light.shadow; s.mapSize.set(n, n); if (s.map) { s.map.depthTexture.dispose(); s.map.dispose(); }
  const m = s.map = new WebGLRenderTarget(n, n, { format: RedFormat }), d = m.depthTexture = new DepthTexture(n, n, UnsignedIntType); d.compareFunction = LessEqualCompare; d.minFilter = d.magFilter = LinearFilter; s.camera.updateProjectionMatrix();
}
/* 畫布畫好、傳到顯示晶片後就把主記憶體那份還回去（只能用在顯示卡重置時會整頁重來的場景） */
export const once = t => { t.onUpdate = () => { t.onUpdate = null; t.image.width = t.image.height = 1; }; return t; };
