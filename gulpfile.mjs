// Импорт необходимых модулей Gulp и плагинов
import { src, dest, watch, series, parallel } from 'gulp';

// Импорт Sass: dart-sass как основной движок, gulp-sass как обертка Gulp
import * as dartSass from 'sass';
import gulpSass from 'gulp-sass';
const sass = gulpSass(dartSass);

import concat from 'gulp-concat';
import sourcemaps from 'gulp-sourcemaps';

import autoprefixer from 'autoprefixer';
import fileInclude from 'gulp-file-include';
import plumber from 'gulp-plumber';
import terser from 'gulp-terser';
import babel from 'gulp-babel';

import browserSync from 'browser-sync';
const bs = browserSync.create();

import { deleteAsync } from 'del';
import postcss from 'gulp-postcss';
import cssnano from 'cssnano';
import fse from 'fs-extra'; // Для копирования ассетов

// --- Настройки путей ---
const paths = {
  src: 'src/',
  build: 'build/',
  styles: 'src/scss/**/*.scss',
  js: 'src/js/app.js',
  componentsJs: 'src/components/**/*.js',
  html: 'src/**/*.html',
  assets: 'src/assets',
  buildCss: 'build/css/',
  buildJs: 'build/js/',
  buildAssets: 'build/assets/'
};

// --- Задача: Очистка папки сборки ---
async function clean() {
  console.log('Очистка папки сборки...');
  return deleteAsync(paths.build);
}

// --- Задача: CSS стили ---
function style() {
  console.log('Компиляция стилей...');
  const plugins = [
    autoprefixer({ cascade: false }),
    cssnano({ preset: 'default' })
  ];

  return src(paths.styles, { sourcemaps: true })
    .pipe(plumber())
    .pipe(sass({ outputStyle: 'expanded' }).on('error', sass.logError))
    .pipe(postcss(plugins))
    .pipe(concat('style.min.css'))
    .pipe(dest(paths.buildCss, { sourcemaps: '.' }))
    .pipe(bs.stream());
}

// --- Задача: Копирование ассетов ---
async function copyAssets() {
  console.log('Копирование ассетов с использованием fs-extra...');
  try {
    await fse.ensureDir(paths.buildAssets);
    await fse.copy(paths.assets, paths.buildAssets, { overwrite: true });
    console.log('Ассеты успешно скопированы.');
    bs.reload();
  } catch (err) {
    console.error('Ошибка при копировании ассетов:', err);
  }
}

// --- Задача: Сборка JS для продакшена ---
function build_js() {
  console.log('Сборка JS для продакшена...');
  return src([paths.componentsJs, paths.js], { sourcemaps: true })
    .pipe(plumber())
    .pipe(babel({ presets: ['@babel/preset-env'] }))
    .pipe(terser())
    .pipe(concat('main.min.js'))
    .pipe(dest(paths.buildJs, { sourcemaps: '.' }));
}

// --- Задача: Сборка JS для разработки ---
function dev_js() {
  console.log('Сборка JS для разработки...');
  return src([paths.componentsJs, paths.js], { sourcemaps: true })
    .pipe(plumber())
    .pipe(terser())
    .pipe(concat('main.min.js'))
    .pipe(dest(paths.buildJs, { sourcemaps: '.' }))
    .pipe(bs.stream());
}

// --- Задача: HTML ---
function html() {
  console.log('Обработка HTML...');
  return src([paths.html, `!${paths.src}components/**/*.html`])
    .pipe(plumber())
    .pipe(fileInclude({ prefix: '@@', basepath: '@file' }))
    .pipe(dest(paths.build))
    .pipe(bs.stream());
}

// --- BrowserSync ---
function bs_html() {
  console.log('Запуск BrowserSync...');
  bs.init({
    server: { baseDir: paths.build },
    browser: 'default',
    logPrefix: 'BS-HTML:',
    logLevel: 'info',
    logConnections: true,
    logFileChanges: true,
    open: true
  });
}

// --- Наблюдение за файлами ---
function watching() {
  console.log('Запуск наблюдения за файлами...');
  watch(paths.html, html);
  watch(paths.styles, style);
  watch([paths.js, paths.componentsJs], dev_js);
  watch(paths.assets + '/**/*', copyAssets);
}

// --- Экспорт задач ---
export { clean, style, build_js, dev_js, html, bs_html, watching, copyAssets };

// --- Основные задачи ---
export default series(
  clean,
  parallel(style, dev_js, html, copyAssets),
  parallel(bs_html, watching)
);

export const build = series(
  clean,
  parallel(style, build_js, html, copyAssets)
);
