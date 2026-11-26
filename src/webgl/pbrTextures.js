const CARBON_TEXTURE_PATHS = {
  color: '/textures/carbon/color.jpg',
  normal: '/textures/carbon/normal.jpg',
  roughness: '/textures/carbon/roughness.jpg',
  ao: '/textures/carbon/ao.jpg',
};

const FALLBACK_PIXELS = {
  color: new Uint8Array([58, 64, 70, 255]),
  normal: new Uint8Array([128, 128, 255, 255]),
  roughness: new Uint8Array([215, 215, 215, 255]),
  ao: new Uint8Array([220, 220, 220, 255]),
};

const imageCache = new Map();

function loadSharedImage(url) {
  if (imageCache.has(url)) return imageCache.get(url);

  const promise = new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(new Error(`Failed to load PBR texture ${url}: ${err?.message || err}`));
    img.src = url;
  });

  imageCache.set(url, promise);
  return promise;
}

/**
 * Loads the 1K CC0 PBR texture set (color, normal, roughness, ao) once per page
 * and uploads it cleanly with mipmaps and REPEAT wrapping to the given WebGL context.
 */
export function loadCarbonPbrTextures(gl) {
  let destroyed = false;
  const anisoExt =
    gl.getExtension('EXT_texture_filter_anisotropic') ||
    gl.getExtension('WEBKIT_EXT_TEXTURE_FILTER_ANISOTROPIC') ||
    gl.getExtension('MOZ_EXT_TEXTURE_FILTER_ANISOTROPIC');
  const maxAniso = anisoExt ? Math.min(4, gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1) : 1;

  const textures = {};
  for (const [key, fallback] of Object.entries(FALLBACK_PIXELS)) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, fallback);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    textures[key] = tex;

    loadSharedImage(CARBON_TEXTURE_PATHS[key])
      .then((img) => {
        if (destroyed || gl.isContextLost()) return;
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        if (anisoExt && maxAniso > 1) {
          gl.texParameterf(gl.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
        }
      })
      .catch((err) => {
        console.warn(err.message);
      });
  }

  return {
    bind(unitBase = 0) {
      gl.activeTexture(gl.TEXTURE0 + unitBase);
      gl.bindTexture(gl.TEXTURE_2D, textures.color);
      gl.activeTexture(gl.TEXTURE0 + unitBase + 1);
      gl.bindTexture(gl.TEXTURE_2D, textures.normal);
      gl.activeTexture(gl.TEXTURE0 + unitBase + 2);
      gl.bindTexture(gl.TEXTURE_2D, textures.roughness);
      gl.activeTexture(gl.TEXTURE0 + unitBase + 3);
      gl.bindTexture(gl.TEXTURE_2D, textures.ao);
    },
    destroy() {
      destroyed = true;
      for (const tex of Object.values(textures)) {
        gl.deleteTexture(tex);
      }
    },
  };
}
