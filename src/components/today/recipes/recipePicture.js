const files = import.meta.glob('../../../assets/recipes/*.webp', { eager: true, import: 'default', query: '?url' })
const pictures = Object.fromEntries(Object.entries(files).map(([path, url]) => [path.match(/([\w-]+)\.webp$/)[1], url]))

export const recipePicture = (key) => pictures[key]
