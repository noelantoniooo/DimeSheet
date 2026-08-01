// Rasterize the vector logo to a 1024px PNG that @capacitor/assets can use as
// the single source for all Android icon densities + the splash screen.
const sharp = require('sharp')
const fs = require('fs')
const path = require('path')

const outDir = path.join(__dirname, '..', 'assets')
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir)

sharp(path.join(__dirname, '..', 'public', 'logo.svg'), { density: 384 })
  .resize(1024, 1024)
  .png()
  .toFile(path.join(outDir, 'logo.png'))
  .then(() => console.log('wrote assets/logo.png (1024x1024)'))
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
