/**
 * Shared Premultiplied-Alpha Charcoal Grain Atlas Loader & WebGL Instancing Helper
 * - Atlas: /provisorio/atlas-graos-v3.png (1536x576, 8 cols x 3 rows, 192x192 cells)
 * - Occupied cells: 0..18 (19 grains); cells 19..23 are empty and never sampled
 * - Centered 104x104 crop encloses every grain with >= 10px transparent margin to prevent mip bleed
 */

export const ATLAS_URL = '/provisorio/atlas-graos-v3.png';
export const ATLAS_COLS = 8;
export const ATLAS_ROWS = 3;
export const ATLAS_GRAIN_COUNT = 19;
export const ATLAS_CELL_PX = 192;
export const ATLAS_CROP_PX = 104;
export const ATLAS_AVG_VISIBLE_PX = 68;
export const ATLAS_MAX_VISIBLE_PX = 83;

let sharedImagePromise = null;

function loadAtlasImage() {
  if (sharedImagePromise) return sharedImagePromise;

  sharedImagePromise = new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(new Error(`Failed to load grain atlas ${ATLAS_URL}: ${err?.message || err}`));
    img.src = ATLAS_URL;
  });

  return sharedImagePromise;
}

export function getInstancingApi(gl) {
  if (!gl) return null;
  if (typeof gl.drawArraysInstanced === 'function' && typeof gl.vertexAttribDivisor === 'function') {
    return {
      drawArraysInstanced: (mode, first, count, primcount) =>
        gl.drawArraysInstanced(mode, first, count, primcount),
      vertexAttribDivisor: (loc, div) => gl.vertexAttribDivisor(loc, div),
    };
  }
  const ext = gl.getExtension('ANGLE_instanced_arrays');
  if (!ext) return null;
  return {
    drawArraysInstanced: (mode, first, count, primcount) =>
      ext.drawArraysInstancedANGLE(mode, first, count, primcount),
    vertexAttribDivisor: (loc, div) => ext.vertexAttribDivisorANGLE(loc, div),
  };
}

export function loadGrainAtlas(gl, onReady = null) {
  let destroyed = false;
  let ready = false;
  const isWebGL2 =
    typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  // 1x1 transparent premultiplied placeholder until PNG finishes loading
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  const anisoExt =
    gl.getExtension('EXT_texture_filter_anisotropic') ||
    gl.getExtension('WEBKIT_EXT_TEXTURE_FILTER_ANISOTROPIC') ||
    gl.getExtension('MOZ_EXT_TEXTURE_FILTER_ANISOTROPIC');
  const maxAniso = anisoExt
    ? Math.min(4, gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1)
    : 1;

  loadAtlasImage()
    .then((img) => {
      if (destroyed || gl.isContextLost()) return;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);

      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      if (isWebGL2) {
        // Cap max mip level to 4 (12px cells with ~2.75px zero-alpha border) so cells never bleed
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 4);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      } else {
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      }

      if (anisoExt && maxAniso > 1) {
        gl.texParameterf(gl.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
      }

      ready = true;
      if (onReady) onReady();
    })
    .catch((err) => {
      console.warn(err.message);
    });

  return {
    texture: tex,
    isReady() {
      return ready;
    },
    bind(unit = 0) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
    },
    destroy() {
      destroyed = true;
      gl.deleteTexture(tex);
    },
  };
}
