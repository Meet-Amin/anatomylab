if (['car', 'heart'].includes(new URLSearchParams(location.search).get('model'))) {
  document.title = 'AnatomyLab · Spatial Tutor'
  import('./main.jsx')
} else {
  import('./atlas/App.jsx')
}
