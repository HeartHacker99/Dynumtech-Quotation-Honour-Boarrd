(function(){
  if (typeof window.createPdfHonourBoardEntry !== 'function') return;
  window.EDITOR_TEMPLATES = window.EDITOR_TEMPLATES || [];
  window.EDITOR_TEMPLATES.push(
    window.createPdfHonourBoardEntry('glass-effect', 'straight-top'),
    window.createPdfHonourBoardEntry('glass-effect', 'gable-top'),
    window.createPdfHonourBoardEntry('glass-effect', 'hill-top')
  );
})();
