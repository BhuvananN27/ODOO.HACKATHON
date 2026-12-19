// Authored in sRGB. The same swatches feed Three's linear pipeline and the DOM.
export const morning={
 vermilion:'#dd4027',lemon:'#ffefae',isabella:'#c5a56e',medici:'#547076',olive:'#837e31',
 slate:'#253122',tyrian:'#12354e',amber:'#f99d1b',salvia:'#97acc8',sulphur:'#f5ecc2',cinnamon:'#eeb480',
 porcelain:'#f7f6f2',warm:'#fdfcf9',white:'#ffffff',ink:'#202723',secondary:'#59635d',border:'#dfe2db',quiet:'#eff0eb',
 action:'#b32e1c',pressed:'#8c2316',positive:'#23634a'
}
export function applyPalette(){
 for(const [key,value] of Object.entries(morning))document.documentElement.style.setProperty('--fg-'+key,value)
}
