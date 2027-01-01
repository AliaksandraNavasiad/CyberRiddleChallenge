// Loads one world's textures and sounds at a time. Script tags work from a server and from disk alike.
window.Assets = (() => {
  window.PACKS = {};
  const pending = {};

  const load = (name) =>
    (pending[name] ??= new Promise((resolve, reject) => {
      const tag = document.createElement('script');
      tag.src = `assets/worlds/${name}.js`;
      tag.onload = () => resolve(PACKS[name]);
      tag.onerror = () => {
        delete pending[name]; // so that the next attempt asks again
        tag.remove();
        reject(new Error(`Could not load ${name}`));
      };
      document.head.append(tag);
    }));

  return { load };
})();
