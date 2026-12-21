t262 — КУМУЛЯТИВНЫЙ архив t254–t262 (файлы в корне, распаковать поверх папки игры).
Удалены режимы «Время тьмы» и «Приключение». Картинки img/story-*.jpg СОХРАНЕНЫ (8 шт., пойдут в «Таверну»).

ПОСЛЕ РАСПАКОВКИ удалите у себя вручную старые файлы (они больше не подключаются):
  darkness.js
  darkness_data.js
  DARKNESS_README.txt
  remove_darkness.bat
  remove_darkness.ps1

Что вырезано:
- index.html: блок DARKNESS:BEGIN…END (DARKNESS_ENABLED, darkness_data.js, darkness.js); ?v=t262, BUILD t262.
- js/modes.js: 3 блока DARKNESS (меню, настройка, запуск); режим «Приключение» — кнопка в «Играть», campaignMenu, missionBrief, CAMP_ACT (5 миссий Акта I), хранилище dragon-camp, campJump, итоговые окна миссий Акта. Движок миссий оставлен — на нём работают уроки обучения.
- js/main.js: сброс campJump.
- css/game.css: стили списка миссий Приключения (.cm.mis), .stars3, .bigstars. Стили .camp/.cm/.brief оставлены — их используют уроки.
- Тексты: «Играть — Спуск или Арена дракона»; финал обучения — «Ты готов к Таверне, Спуску и Арене дракона».
Тест: t262_work/t262_check.js (WebKit 390×844). Скриншот: shots/t262_menu_390x844.png
