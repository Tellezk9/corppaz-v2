-- Dirección amigable de cada convocatoria: /vacantes/<slug>/ (sale del título y no cambia si el título se edita después).
ALTER TABLE convocatorias ADD COLUMN slug TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_convocatorias_slug ON convocatorias (slug);

-- Slugs de las convocatorias que ya existían (si la fila no existe, no hace nada).
UPDATE convocatorias SET slug = 'profesional-de-acompanamiento-comercial' WHERE id = 'vacante-14';
UPDATE convocatorias SET slug = 'adquisicion-de-motores-fuera-de-borda' WHERE id = 'cotizacion-motores-fuera-de-borda';
UPDATE convocatorias SET slug = 'servicio-de-logistica-para-eventos-de-capacitacion' WHERE id = 'cotizacion-logistica-eventos-capacitacion';
UPDATE convocatorias SET slug = 'adquisicion-de-materiales-y-equipos-para-viveros' WHERE id = 'cotizacion-materiales-equipos-viveros';
UPDATE convocatorias SET slug = 'adquisicion-de-embarcaciones-tipo-canoa' WHERE id = 'cotizacion-embarcaciones-tipo-canoa';
UPDATE convocatorias SET slug = 'adquisicion-de-herramientas' WHERE id = 'vacante-adquisicion-herramientas';
UPDATE convocatorias SET slug = 'coordinador-de-proyecto' WHERE id = 'vacante-1';
UPDATE convocatorias SET slug = 'profesional-o-tecnico-pecuario-especialista-en-especies-menores' WHERE id = 'vacante-2';
UPDATE convocatorias SET slug = 'profesional-agricola-especialista-en-cacao' WHERE id = 'vacante-3';
UPDATE convocatorias SET slug = 'tecnico-o-tecnologo-especialista-en-cacao' WHERE id = 'vacante-4';
UPDATE convocatorias SET slug = 'experto-local' WHERE id = 'vacante-5';
UPDATE convocatorias SET slug = 'contador-publico' WHERE id = 'vacante-6';
UPDATE convocatorias SET slug = 'profesional-en-areas-administrativas-o-contables' WHERE id = 'vacante-7';
UPDATE convocatorias SET slug = 'profesional-en-areas-sociales-y-humanas' WHERE id = 'vacante-8';
UPDATE convocatorias SET slug = 'mujeres-de-la-comunidad-para-zonas-de-cuidado' WHERE id = 'vacante-9';
UPDATE convocatorias SET slug = 'traductor-para-acompanamiento-linguistico' WHERE id = 'vacante-10';
UPDATE convocatorias SET slug = 'profesional-ingeniero-ambiental' WHERE id = 'vacante-11';
UPDATE convocatorias SET slug = 'profesional-en-ciencias-administrativas' WHERE id = 'vacante-12';
UPDATE convocatorias SET slug = 'tecnico-en-obras-rurales' WHERE id = 'vacante-13';
