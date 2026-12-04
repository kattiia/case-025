
"use strict";


/* ==================================================
   01. КОНФИГУРАЦИЯ ПРОЕКТА
================================================== */

const CONFIG = {
    caseNumber: "025",

    storageKey: "case025_progress_v1",

    assets: {
        images: "assets/images/",
        portraits: "assets/portraits/",
        videos: "assets/videos/",
        surveillance: "assets/surveillance/",
        documents: "assets/documents/",
        audio: "assets/audio/"
    },

    notificationDuration: 4000
};


/* ==================================================
   02. РЕЕСТР СТРАНИЦ
================================================== */

const PAGE_NAMES = {
    home: "Материалы расследования",
    videos: "Видеозаписи",
    analytics: "Аналитические заключения",
    permissions: "Реестр разрешений",
    correspondence: "Переписка",
    events: "Журнал событий",
    reconstruction: "Реконструкция событий",
    classified: "Закрытые материалы",
    surveillance: "Наружное наблюдение",
    identification: "Идентификация субъектов",
    dossiers: "Личные дела",
    final: "Идеальное преступление"
};


const PAGE_ACCESS = {
    home: 0,
    videos: 0,
    analytics: 0,
    permissions: 0,
    correspondence: 0,
    events: 0,
    reconstruction: 0,

    classified: 1,
    surveillance: 1,
    identification: 1,

    dossiers: 2,
    final: 2
};


/* ==================================================
   03. СОСТОЯНИЕ ПРИЛОЖЕНИЯ
================================================== */

function createDefaultProgress() {

    return {
        version: 1,

        accessLevel: 0,

        reconstructionCompleted: false,

        identificationCompleted: false,

        reconstruction: {
            order: [],
            answers: {}
        },

        identification: {
            subjectX: "",
            passNumber: "",
            shoeSize: "",
            subjectY: "",
            evidenceId: "",
            crimeStatus: ""
        }
    };
}


let progress = createDefaultProgress();

let currentPage = "home";

let pageHistory = [];

let notificationTimer = null;


/* ==================================================
   04. СОХРАНЕНИЕ И ВОССТАНОВЛЕНИЕ ПРОГРЕССА
================================================== */

function saveProgress() {

    try {

        localStorage.setItem(
            CONFIG.storageKey,
            JSON.stringify(progress)
        );

    } catch (error) {

        console.warn(
            "Не удалось сохранить прогресс:",
            error
        );

    }
}


function loadProgress() {

    try {

        const saved = localStorage.getItem(
            CONFIG.storageKey
        );

        if (!saved) {
            return;
        }

        const parsed = JSON.parse(saved);

        if (!parsed || parsed.version !== 1) {
            return;
        }

        const defaults = createDefaultProgress();

        progress = {
            ...defaults,
            ...parsed,

            reconstruction: {
                ...defaults.reconstruction,
                ...parsed.reconstruction
            },

            identification: {
                ...defaults.identification,
                ...parsed.identification
            }
        };

        // Восстановление согласованного уровня доступа

        progress.accessLevel =
            progress.reconstructionCompleted === true
                ? (
                    progress.identificationCompleted === true
                        ? 2
                        : 1
                )
                : 0;

    } catch (error) {

        console.warn(
            "Не удалось восстановить прогресс:",
            error
        );

        progress = createDefaultProgress();

    }
}


/* ==================================================
   05. ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
================================================== */

function $(selector, parent = document) {

    return parent.querySelector(selector);
}


function $$(selector, parent = document) {

    return Array.from(
        parent.querySelectorAll(selector)
    );
}


function escapeHTML(value) {

    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}


function normalizeText(value) {

    return String(value ?? "")
        .trim()
        .toLowerCase()
        .replace(/ё/g, "е")
        .replace(/\s+/g, " ");
}


function normalizeIdentifier(value) {

    return String(value ?? "")
        .trim()
        .toUpperCase()
        .replace(/[–—−]/g, "-")
        .replace(/\s+/g, "");
}


function shuffleArray(array) {

    const result = [...array];

    for (let i = result.length - 1; i > 0; i--) {

        const j = Math.floor(
            Math.random() * (i + 1)
        );

        [result[i], result[j]] =
            [result[j], result[i]];

    }

    return result;
}


/* ==================================================
   06. УПРАВЛЕНИЕ УРОВНЕМ ДОСТУПА
================================================== */

function canAccessPage(pageName) {

    if (
        !Object.prototype.hasOwnProperty.call(
            PAGE_ACCESS,
            pageName
        )
    ) {
        return false;
    }

    return progress.accessLevel >= PAGE_ACCESS[pageName];
}


function unlockAccess(level) {

    if (level === 1) {

        progress.reconstructionCompleted = true;

    } else if (
        level === 2 &&
        progress.reconstructionCompleted
    ) {

        progress.identificationCompleted = true;

    } else {

        return false;

    }

    progress.accessLevel = Math.max(
        progress.accessLevel,
        level
    );

    saveProgress();

    updateUnlockedMaterials();

    updateCaseStatus();

    return true;
}


/* ==================================================
   07. НАВИГАЦИЯ МЕЖДУ СТРАНИЦАМИ
================================================== */

function showPage(
    pageName,
    options = {}
) {

    const {
        addToHistory = true,
        scrollToTop = true
    } = options;


    // Проверка доступа

    if (!canAccessPage(pageName)) {

        showNotification(
            "Доступ к запрошенным материалам ограничен."
        );

        return false;
    }


    // Поиск страницы

    const targetPage = document.getElementById(
        `page-${pageName}`
    );

    if (!targetPage) {

        showNotification(
            "Запрошенный раздел пока недоступен."
        );

        return false;
    }


    // Закрытие открытого документа

    closeModal();


    // Остановка воспроизведения видео

    $$("video").forEach(video => {

        video.pause();

    });


    // Сохранение истории переходов

    if (
        addToHistory &&
        currentPage !== pageName
    ) {

        pageHistory.push(currentPage);

    }


    // Скрытие остальных страниц

    $$(".page").forEach(page => {

        page.classList.remove("active");

        page.hidden = true;

    });


    // Отображение выбранной страницы

    targetPage.hidden = false;

    targetPage.classList.add("active");

    currentPage = pageName;


    // Обновление навигации

    updateNavigation();


    // Возврат к началу страницы

    if (scrollToTop) {

        window.scrollTo({
            top: 0,
            behavior: "instant"
        });

    }

    return true;
}


function goBack() {

    while (pageHistory.length > 0) {

        const previousPage = pageHistory.pop();

        if (
            previousPage !== currentPage &&
            canAccessPage(previousPage)
        ) {

            const opened = showPage(previousPage, {
                addToHistory: false
            });

            if (opened) {
                return;
            }

        }

    }

    showPage("home", {
        addToHistory: false
    });
}


function goHome() {

    pageHistory = [];

    showPage("home", {
        addToHistory: false
    });
}


function updateNavigation() {

    const pageNameElement = $("#current-page-name");

    const backButton = $("#back-button");

    if (pageNameElement) {

        pageNameElement.textContent =
            PAGE_NAMES[currentPage] ||
            "Архивные материалы";

    }

    if (backButton) {

        backButton.hidden = currentPage === "home";

    }
}


/* ==================================================
   08. ОБНОВЛЕНИЕ СТАТУСА РАССЛЕДОВАНИЯ
================================================== */

function updateCaseStatus() {

    const status = $("#case-status");

    if (!status) {
        return;
    }

    if (progress.identificationCompleted) {

        status.textContent =
            "ЛИЧНОСТИ УСТАНОВЛЕНЫ";

    } else if (progress.reconstructionCompleted) {

        status.textContent =
            "ДОСТУП РАСШИРЕН";

    } else {

        status.textContent =
            "ДЕЛО ОТКРЫТО";

    }
}


/* ==================================================
   09. МОДАЛЬНЫЕ ОКНА
================================================== */

function openModal(reference, content) {

    const modal = $("#archive-modal");

    const referenceElement = $("#modal-reference");

    const contentElement = $("#modal-content");

    if (
        !modal ||
        !referenceElement ||
        !contentElement
    ) {
        return;
    }

    referenceElement.textContent = reference;

    contentElement.innerHTML = content;

    if (!modal.open) {

        modal.showModal();

    }

    modal.scrollTop = 0;

    document.body.style.overflow = "hidden";
}


function closeModal() {

    const modal = $("#archive-modal");

    if (modal && modal.open) {

        modal.close();

    }
}


function initializeModal() {

    const modal = $("#archive-modal");

    const closeButton = $("#modal-close");

    if (!modal) {
        return;
    }

    if (closeButton) {

        closeButton.addEventListener(
            "click",
            closeModal
        );

    }

    modal.addEventListener("close", () => {

        $$("video", modal).forEach(video => {

            video.pause();

        });

        document.body.style.overflow = "";

        const content = $("#modal-content");

        if (content) {
            content.innerHTML = "";
        }

    });

    modal.addEventListener("click", event => {

        if (event.target !== modal) {
            return;
        }

        const rect = modal.getBoundingClientRect();

        const outside =
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom;

        if (outside) {

            closeModal();

        }

    });
}


/* ==================================================
   10. СИСТЕМНЫЕ УВЕДОМЛЕНИЯ
================================================== */

function showNotification(
    message,
    duration = CONFIG.notificationDuration
) {

    const notification = $("#system-notification");

    if (!notification) {
        return;
    }

    clearTimeout(notificationTimer);

    notification.textContent = message;

    notification.hidden = false;

    notificationTimer = setTimeout(() => {

        notification.hidden = true;

    }, duration);
}





/* ==================================================
   11. ДОПОЛНИТЕЛЬНЫЕ МАТЕРИАЛЫ
================================================== */

function updateUnlockedMaterials() {

    const container = $("#unlocked-materials");

    if (!container) {
        return;
    }


    container.innerHTML = "";

    container.hidden = true;


    if (!progress.reconstructionCompleted) {
        return;
    }


    // Формирование доступных страниц

    renderClassifiedArchive();

    renderSurveillanceArchive();

    renderIdentificationArchive();

    renderDossiersArchive();

    renderFinalArchive();


    // Карточки первого уровня разблокировки

    const cards = [

        {
            number: "07",

            category: "CLASSIFIED",

            page: "classified",

            title: "Закрытые материалы",

            description: "2 документа особой секретности",

            accent: false
        },

        {
            number: "08",

            category: "SURVEILLANCE",

            page: "surveillance",

            title: "Наружное наблюдение",

            description: "4 фотографических материала",

            accent: false
        },

        {
            number: "09",

            category: "IDENTIFICATION",

            page: "identification",

            title: "Идентификация субъектов",

            description: progress.identificationCompleted
                ? "Идентификация завершена"
                : "Следственное задание",

            accent: true
        }

    ];


    // Карточки второго уровня разблокировки

    
// Карточки второго уровня разблокировки

if (progress.identificationCompleted) {

    cards.push({

        number: "10",

        category: "DOSSIERS",

        page: "dossiers",

        title: "Личные дела",

        description: "2 идентифицированных субъекта",

        accent: false

    });


    cards.push({

        number: "11",

        category: "FINAL",

        page: "final",

        title: "Идеальное преступление",

        description: "Заключительные материалы дела",

        accent: true

    });

}



    // Формирование дополнительных материалов

    container.innerHTML = `

        <div
            class="unlock-panel"
            style="margin-top: 28px;">


            <div class="document-meta">

                <span>ДОПОЛНИТЕЛЬНЫЕ МАТЕРИАЛЫ</span>

                <span class="stamp stamp-success">

                    ДОСТУП РАСШИРЕН

                </span>

            </div>


            <h2 style="margin: 16px 0;">

                Закрытые материалы расследования

            </h2>


            <p class="muted">

                По результатам проведённого
                расследования предоставлен доступ
                к дополнительным документам.

            </p>


            <div class="archive-grid">

                ${cards.map(item => `

                    <button
                        type="button"
                        class="archive-card ${
                            item.accent
                                ? "archive-card-accent"
                                : ""
                        }"
                        data-page="${item.page}">

                        <span class="card-top">

                            <span class="card-category">

                                ${item.category}

                            </span>

                            <span class="card-number">

                                ${item.number}

                            </span>

                        </span>

                        <span class="card-title">

                            ${escapeHTML(item.title)}

                        </span>

                        <span class="card-description">

                            ${escapeHTML(item.description)}

                        </span>

                        <span class="card-action">

                            Открыть →

                        </span>

                    </button>

                `).join("")}

            </div>


        </div>

    `;


    container.hidden = false;
}


/* ==================================================
   12. ОБРАБОТЧИКИ НАВИГАЦИИ
================================================== */

function initializeNavigation() {

    document.addEventListener("click", event => {

        const pageButton = event.target.closest(
            "[data-page]"
        );

        if (!pageButton || pageButton.disabled) {
            return;
        }

        const pageName = pageButton.dataset.page;

        if (pageName === "home") {

            goHome();

        } else {

            showPage(pageName);

        }

    });


    const backButton = $("#back-button");

    if (backButton) {

        backButton.addEventListener(
            "click",
            goBack
        );

    }
}



/* ==================================================
   13. ИНИЦИАЛИЗАЦИЯ ПРИЛОЖЕНИЯ
================================================== */

function initializeApp() {

    loadProgress();

    initializeNavigation();

    initializeModal();

    // Формирование архивных материалов

    renderVideoArchive();
    renderAnalyticsArchive();
renderPermissionsArchive();
renderCorrespondenceArchive();
renderEventsArchive();
renderReconstructionArchive();
    // Обновление состояния расследования

    updateCaseStatus();

    updateUnlockedMaterials();

    showPage("home", {
        addToHistory: false,
        scrollToTop: false
    });

    console.info(
        "Цифровой архив. Дело №025. Система инициализирована."
    );
}


document.addEventListener(
    "DOMContentLoaded",
    initializeApp
);


/* ==================================================
   14. РЕЕСТР АРХИВНЫХ ВИДЕОЗАПИСЕЙ
================================================== */

const VIDEO_ARCHIVE = [

    {
        id: "VID-025-01",

        title: "Кофейня The Black Cup",

        file: "vid_025_01_miller.mp4",

        camera: "BC-CAM-02",

        location: "Зал кофейни",

        source: "Система видеонаблюдения",

        archiveStart: "19:29",

        archiveEnd: "20:08",

        fragmentStart: "19:34:12",

        fragmentEnd: "19:34:22",

        audio: "Недоступен"
    },

    {
        id: "VID-025-02",

        title: "Приёмная частной коллекции",

        file: "vid_025_02_morris.mp4",

        camera: "PC-CAM-02",

        location: "Приёмная №02",

        source: "Система видеонаблюдения",

        archiveStart: "19:00",

        archiveEnd: "20:15",

        fragmentStart: "19:04:55",

        fragmentEnd: "19:05:05",

        audio: "Недоступен"
    },

    {
        id: "VID-025-03",

        title: "Сеанс видеоконференции",

        file: "vid_025_03_blackwood.mp4",

        camera: "CAB-03",

        location: "Кабинет куратора №03",

        source: "Видеоконференция VC-1842",

        archiveStart: "19:25",

        archiveEnd: "20:02",

        fragmentStart: "19:46:30",

        fragmentEnd: "19:46:40",

        audio: "Недоступен"
    },

    {
        id: "VID-025-04",

        title: "Пост службы безопасности",

        file: "vid_025_04_walters.mp4",

        camera: "PC-CAM-01",

        location: "Пост охраны №01",

        source: "Система видеонаблюдения",

        archiveStart: "19:20",

        archiveEnd: "20:05",

        fragmentStart: "19:39:55",

        fragmentEnd: "19:40:05",

        audio: "Недоступен"
    }

];


/* ==================================================
   15. ФОРМИРОВАНИЕ ВИДЕОКАРТОЧЕК
================================================== */

function renderVideoArchive() {

    const container = $("#videos-content");

    if (!container) {
        return;
    }

    container.innerHTML = `

        <div class="notice">

            Предоставленные материалы представляют
            собой отдельные фрагменты архивных записей.

            Полные интервалы наблюдения указаны
            в регистрационных данных.

            Результаты анализа полных записей
            доступны в разделе
            «Аналитические заключения».

        </div>

        <div class="video-grid">

            ${VIDEO_ARCHIVE.map(item => `

                <article class="video-card">

                    <div class="document-meta">

                        <span>${item.id}</span>

                        <span class="stamp">
                            АРХИВНАЯ ЗАПИСЬ
                        </span>

                    </div>

                    <h2 class="video-card-title">

                        ${item.title}

                    </h2>

                    <div class="video-frame">

                        <video
                            id="video-${item.id}"
                            data-archive-id="${item.id}"
                            data-start-time="${item.fragmentStart}"
                            controls
                            playsinline
                            muted
                            preload="metadata">

                            <source
                                src="${CONFIG.assets.videos}${item.file}"
                                type="video/mp4">

                            Ваш браузер не поддерживает
                            воспроизведение видео.

                        </video>

                        <div class="video-overlay">

                            <span class="video-camera">

                                ${item.camera}

                            </span>

                            <span
                                class="video-timestamp"
                                id="timestamp-${item.id}">

                                ${item.fragmentStart}

                            </span>

                            <span class="video-recording">

                                <span class="recording-dot"></span>

                                REC

                            </span>

                        </div>

                    </div>

                    <div class="video-metadata">

                        <div>
                            <strong>Источник:</strong>
                            ${item.source}
                        </div>

                        <div>
                            <strong>Идентификатор:</strong>
                            ${item.camera}
                        </div>

                        <div>
                            <strong>Местоположение:</strong>
                            ${item.location}
                        </div>

                        <div>
                            <strong>Архивный интервал:</strong>
                            ${item.archiveStart}
                            —
                            ${item.archiveEnd}
                        </div>

                        <div>
                            <strong>Доступный фрагмент:</strong>
                            ${item.fragmentStart}
                            —
                            ${item.fragmentEnd}
                        </div>

                        <div>
                            <strong>Аудиоканал:</strong>
                            ${item.audio}
                        </div>

                    </div>

                </article>

            `).join("")}

        </div>

        <div class="button-group">

            <button
                type="button"
                class="button button-secondary"
                data-page="analytics">

                Аналитические заключения →

            </button>

        </div>

    `;

    initializeVideoPlayers();
}


/* ==================================================
   16. РАСЧЁТ АРХИВНОГО ВРЕМЕНИ
================================================== */

function timeToSeconds(time) {

    const parts = time
        .split(":")
        .map(Number);

    const hours = parts[0] || 0;

    const minutes = parts[1] || 0;

    const seconds = parts[2] || 0;

    return (
        hours * 3600 +
        minutes * 60 +
        seconds
    );
}


function secondsToTime(totalSeconds) {

    const secondsInDay = 86400;

    const normalized = (
        (Math.floor(totalSeconds) % secondsInDay) +
        secondsInDay
    ) % secondsInDay;

    const hours = Math.floor(
        normalized / 3600
    );

    const minutes = Math.floor(
        (normalized % 3600) / 60
    );

    const seconds = normalized % 60;

    return [hours, minutes, seconds]

        .map(value =>
            String(value).padStart(2, "0")
        )

        .join(":");
}


function updateVideoTimestamp(video) {

    const archiveId =
        video.dataset.archiveId;

    const startTime =
        video.dataset.startTime;

    const timestamp = document.getElementById(
        `timestamp-${archiveId}`
    );

    if (!timestamp || !startTime) {
        return;
    }

    const startSeconds =
        timeToSeconds(startTime);

    const playbackSeconds =
        Number.isFinite(video.currentTime)
            ? video.currentTime
            : 0;

    const archiveSeconds =
        startSeconds + playbackSeconds;

    timestamp.textContent =
        secondsToTime(archiveSeconds);
}


/* ==================================================
   17. УПРАВЛЕНИЕ ВИДЕОПЛЕЕРАМИ
================================================== */

function initializeVideoPlayers() {

    const videos = $$(
        "#videos-content video"
    );

    videos.forEach(video => {

        // Обновление времени при воспроизведении

        video.addEventListener(
            "timeupdate",
            () => updateVideoTimestamp(video)
        );


        // Обновление времени при перемотке

        video.addEventListener(
            "seeking",
            () => updateVideoTimestamp(video)
        );

        video.addEventListener(
            "seeked",
            () => updateVideoTimestamp(video)
        );


        // Установка начального времени

        video.addEventListener(
            "loadedmetadata",
            () => updateVideoTimestamp(video)
        );


        // Остановка других записей

        video.addEventListener("play", () => {

            videos.forEach(otherVideo => {

                if (otherVideo !== video) {

                    otherVideo.pause();

                }

            });

        });


        // Фиксация времени после окончания

        video.addEventListener("ended", () => {

            updateVideoTimestamp(video);

        });


        // Обработка отсутствующего файла

        video.addEventListener("error", () => {

            console.error(
                "Ошибка загрузки видеозаписи:",
                video.dataset.archiveId
            );

            showNotification(
                "Не удалось загрузить архивную видеозапись."
            );

        });

        const source = video.querySelector("source");

        if (source) {

            source.addEventListener("error", () => {

                console.error(
                    "Видеофайл недоступен:",
                    source.getAttribute("src")
                );

                showNotification(
                    "Архивный видеофайл недоступен."
                );

            });

        }

        updateVideoTimestamp(video);

    });
}

/* ==================================================
   18. РЕЕСТР АНАЛИТИЧЕСКИХ ЗАКЛЮЧЕНИЙ
================================================== */

const ANALYTICS_ARCHIVE = [

    {
        id: "ANA-025-01",

        title: "Анализ видеозаписи кофейни",

        subtitle: "Кофейня The Black Cup",

        videoId: "VID-025-01",

        source: "BC-CAM-02",

        location: "Зал кофейни",

        subject: "Артур Миллер",

        archiveStart: "19:29",

        archiveEnd: "20:08",

        continuity: "Непрерывная запись",

        interruptions: "Не обнаружены",

        events: [

            {
                time: "19:29",
                description: "Прибытие в кофейню"
            },

            {
                time: "19:31",
                description: "Оплата заказа"
            },

            {
                time: "19:34",
                description: "Изучение документов"
            },

            {
                time: "20:08",
                description: "Выход из кофейни"
            }

        ],

        conclusion: `
            В течение исследуемого интервала
            объект наблюдения находился
            в помещении кофейни.

            Фактов выхода из помещения
            до 20:08 не зафиксировано.
        `
    },


    {
        id: "ANA-025-02",

        title: "Анализ видеозаписи приёмной",

        subtitle: "Частная коллекция",

        videoId: "VID-025-02",

        source: "PC-CAM-02",

        location: "Приёмная №02",

        subject: "Виктор Моррис",

        archiveStart: "19:00",

        archiveEnd: "20:15",

        continuity: "Непрерывная запись",

        interruptions: "Не обнаружены",

        events: [

            {
                time: "19:03",
                description: "Нахождение в приёмной"
            },

            {
                time: "19:05",
                description: "Выход из здания"
            }

        ],

        conclusion: `
            В 19:05 объект наблюдения
            покинул здание частной коллекции.

            В течение оставшегося интервала
            архивной записи повторного
            появления объекта наблюдения
            в приёмной не зафиксировано.
        `
    },


    {
        id: "ANA-025-03",

        title: "Анализ сеанса видеоконференции",

        subtitle: "Сеанс связи VC-1842",

        videoId: "VID-025-03",

        source: "VC-1842 / CAB-03",

        location: "Кабинет куратора №03",

        subject: "Элизабет Блэквуд",

        archiveStart: "19:25",

        archiveEnd: "20:02",

        continuity: "Непрерывный сеанс связи",

        interruptions: "Не обнаружены",

        events: [

            {
                time: "19:25",
                description: "Подключение к видеоконференции"
            },

            {
                time: "19:46",
                description: "Активное участие в обсуждении"
            },

            {
                time: "20:02",
                description: "Завершение сеанса связи"
            }

        ],

        conclusion: `
            Видеоканал оставался активным
            на протяжении всего исследуемого
            интервала.

            Объект наблюдения находился
            в поле зрения камеры.

            Фактов отсутствия участника
            в кадре не зафиксировано.
        `
    },


    {
        id: "ANA-025-04",

        title: "Анализ видеозаписи поста охраны",

        subtitle: "Служба безопасности",

        videoId: "VID-025-04",

        source: "PC-CAM-01",

        location: "Пост охраны №01",

        subject: "Генри Уолтерс",

        archiveStart: "19:20",

        archiveEnd: "20:05",

        continuity: "Непрерывная запись",

        interruptions: "Не обнаружены",

        events: [

            {
                time: "19:20",
                description: "Нахождение на посту охраны"
            },

            {
                time: "19:40",
                description: `
                    Работа с административным
                    терминалом и внесение записи
                    в служебный журнал
                `
            },

            {
                time: "20:05",
                description: `
                    Нахождение на посту охраны
                    на момент окончания
                    исследуемого интервала
                `
            }

        ],

        conclusion: `
            В течение исследуемого интервала
            объект наблюдения находился
            на посту службы безопасности.

            Фактов выхода за пределы
            помещения не зафиксировано.
        `
    }

];


/* ==================================================
   19. АНАЛИТИЧЕСКИЕ ЗАКЛЮЧЕНИЯ
================================================== */


/* --------------------------------------------------
   19.1. Формирование списка документов
-------------------------------------------------- */

function renderAnalyticsArchive() {

    const container = $("#analytics-content");

    if (!container) {
        return;
    }

    container.innerHTML = `

        <div class="notice">

            Заключения подготовлены на основании
            анализа полных архивных записей.

            Представленные сведения подлежат
            сопоставлению с другими материалами
            расследования.

        </div>

        <div class="document-list">

            ${ANALYTICS_ARCHIVE.map(item => `

                <button
                    type="button"
                    class="document-list-item"
                    data-analytics-id="${item.id}">

                    <span>

                        <span class="document-reference">
                            ${item.id}
                        </span>

                        <span class="document-list-title">
                            ${item.title}
                        </span>

                        <span class="document-list-meta">

                            ${item.source}

                            /

                            ${item.archiveStart}
                            —
                            ${item.archiveEnd}

                        </span>

                    </span>

                    <span class="mono accent small-text">
                        Открыть →
                    </span>

                </button>

            `).join("")}

        </div>

        <div class="button-group">

            <button
                type="button"
                class="button button-secondary"
                data-page="videos">

                ← Видеозаписи

            </button>

            <button
                type="button"
                class="button button-secondary"
                data-page="permissions">

                Реестр разрешений →

            </button>

        </div>

    `;


    // Обработчики открытия документов

    $$("[data-analytics-id]", container)

        .forEach(button => {

            button.addEventListener("click", () => {

                openAnalyticsDocument(
                    button.dataset.analyticsId
                );

            });

        });
}


/* --------------------------------------------------
   19.2. Формирование отдельного заключения
-------------------------------------------------- */

function openAnalyticsDocument(documentId) {

    const item = ANALYTICS_ARCHIVE.find(
        document => document.id === documentId
    );

    if (!item) {

        showNotification(
            "Архивный документ не найден."
        );

        return;
    }


    const content = `

        <article class="document">

            <header class="document-header">

                <div class="document-reference">

                    МАТЕРИАЛЫ СЛЕДСТВИЯ / №025

                </div>

                <div class="stamp">

                    КОНФИДЕНЦИАЛЬНО

                </div>

                <h2
                    class="document-title"
                    style="margin-top: 16px;">

                    Аналитическое заключение

                </h2>

                <div class="document-subtitle">

                    ${item.title}

                </div>

            </header>


            <div class="document-body">


                <!-- Регистрационные сведения -->

                <h3>Регистрационные сведения</h3>

                <table class="detail-table">

                    <tbody>

                        <tr>
                            <td>Документ</td>
                            <td>${item.id}</td>
                        </tr>

                        <tr>
                            <td>Видеоматериал</td>
                            <td>${item.videoId}</td>
                        </tr>

                        <tr>
                            <td>Источник</td>
                            <td>${item.source}</td>
                        </tr>

                        <tr>
                            <td>Местоположение</td>
                            <td>${item.location}</td>
                        </tr>

                        <tr>
                            <td>Объект наблюдения</td>
                            <td>${item.subject}</td>
                        </tr>

                        <tr>
                            <td>Архивный интервал</td>

                            <td>

                                ${item.archiveStart}
                                —
                                ${item.archiveEnd}

                            </td>
                        </tr>

                        <tr>
                            <td>Характер записи</td>
                            <td>${item.continuity}</td>
                        </tr>

                        <tr>
                            <td>Разрывы записи</td>
                            <td>${item.interruptions}</td>
                        </tr>

                    </tbody>

                </table>


                <!-- Хронология наблюдения -->

                <h3>Зафиксированные события</h3>

                <div class="table-wrapper">

                    <table class="archive-table">

                        <thead>

                            <tr>
                                <th>Время</th>
                                <th>Событие</th>
                            </tr>

                        </thead>

                        <tbody>

                            ${item.events.map(event => `

                                <tr>

                                    <td>
                                        ${event.time}
                                    </td>

                                    <td>
                                        ${event.description}
                                    </td>

                                </tr>

                            `).join("")}

                        </tbody>

                    </table>

                </div>


                <!-- Результаты анализа -->

                <h3>Результаты анализа</h3>

                <p>

                    ${item.conclusion}

                </p>


                <div style="margin-top: 24px;">

                    <span class="stamp stamp-large">

                        АНАЛИЗ ЗАВЕРШЁН

                    </span>

                </div>

            </div>


            <footer class="document-footer">

                <span>ДЕЛО №025</span>

                <span>${item.id}</span>

            </footer>

        </article>

    `;


    openModal(item.id, content);
}


/* ==================================================
   20. РЕЕСТР ИНДИВИДУАЛЬНЫХ РАЗРЕШЕНИЙ
================================================== */

const PERMISSIONS_ARCHIVE = [

    {
        id: "PR-081",

        pass: "02",

        visitor: null,

        visitorId: "VIS-02",

        validFrom: "14:50",

        validTo: "16:00",

        zone: "03",

        location: "Кабинет куратора №03",

        created: "11:20",

        approved: "12:05",

        activated: "14:50",

        status: "Использовано",

        initiator: "Служба администрации",

        confirmedBy: "ADM-01",

        visitType: "Индивидуальное, однократное",

        accompaniment: "Требуется",

        basis: "Служебная встреча",

        notes: `
            Разрешение предоставлено
            для проведения предварительно
            согласованной встречи.
        `
    },


    {
        id: "PR-082",

        pass: "18",

        visitor: null,

        visitorId: "VIS-18",

        validFrom: "16:00",

        validTo: "17:30",

        zone: "05",

        location: "Выставочный зал №05",

        created: "12:45",

        approved: "13:15",

        activated: "—",

        status: "Отменено",

        initiator: "Служба администрации",

        confirmedBy: "—",

        visitType: "Индивидуальное, однократное",

        accompaniment: "Требуется",

        basis: "Предварительная заявка",

        notes: `
            Посещение отменено
            до начала периода действия
            разрешения.

            Активация не производилась.
        `
    },


    {
        id: "PR-083",

        pass: "21",

        visitor: null,

        visitorId: "VIS-21",

        validFrom: "17:00",

        validTo: "18:00",

        zone: "06",

        location: "Хранилище №06",

        created: "14:10",

        approved: "14:40",

        activated: "—",

        status: "Не использовано",

        initiator: "Служба администрации",

        confirmedBy: "—",

        visitType: "Индивидуальное, однократное",

        accompaniment: "Требуется",

        basis: "Проведение технических работ",

        notes: `
            Посетитель не прибыл
            в течение установленного
            периода действия разрешения.

            Активация не производилась.
        `
    },


    {
        id: "PR-084",

        pass: "07",

        visitor: null,

        visitorId: "VIS-07",

        validFrom: "19:40",

        validTo: "20:00",

        zone: "06",

        location: "Хранилище №06",

        created: "17:35",

        approved: "18:10",

        activated: "19:40",

        status: "Использовано",

        initiator: null,

        confirmedBy: "ADM-01",

        visitType: "Индивидуальное, однократное",

        accompaniment: "Не требуется",

        basis: "Распоряжение уполномоченного лица",

        notes: `
            Сведения о личности посетителя
            и инициаторе разрешения
            ограничены для распространения.

            Посетителю предоставлено право
            самостоятельного посещения
            указанной зоны в пределах
            установленного временного интервала.
        `
    },


    {
        id: "PR-085",

        pass: "19",

        visitor: null,

        visitorId: "VIS-19",

        validFrom: "20:30",

        validTo: "21:00",

        zone: "03",

        location: "Кабинет куратора №03",

        created: "18:20",

        approved: "—",

        activated: "—",

        status: "Ожидает согласования",

        initiator: "Служба администрации",

        confirmedBy: "—",

        visitType: "Индивидуальное, однократное",

        accompaniment: "Требуется",

        basis: "Предварительная заявка",

        notes: `
            Заявка зарегистрирована.

            На момент формирования
            архивной выгрузки согласование
            не завершено.
        `
    }

];


/* ==================================================
   21. РЕЕСТР РАЗРЕШЕНИЙ
================================================== */


/* --------------------------------------------------
   21.1. Формирование таблицы разрешений
-------------------------------------------------- */

function renderPermissionsArchive() {

    const container = $("#permissions-content");

    if (!container) {
        return;
    }

    container.innerHTML = `

        <div class="notice">

            Реестр содержит сведения
            о зарегистрированных индивидуальных
            разрешениях на посещение
            отдельных зон частной коллекции.

            Для просмотра регистрационных
            сведений выберите номер разрешения.

        </div>


        <div class="table-wrapper">

            <table class="archive-table">

                <thead>

                    <tr>

                        <th>Разрешение</th>

                        <th>Пропуск</th>

                        <th>Период действия</th>

                        <th>Зона</th>

                    </tr>

                </thead>


                <tbody>

                    ${PERMISSIONS_ARCHIVE.map(item => `

                        <tr class="clickable-row"
                            data-permission-id="${item.id}">

                            <td>

                                <button
                                    type="button"
                                    class="table-link">

                                    ${item.id}

                                </button>

                            </td>

                            <td>
                                ${item.pass}
                            </td>

                            <td>

                                ${item.validFrom}
                                —
                                ${item.validTo}

                            </td>

                            <td>
                                ${item.zone}
                            </td>

                        </tr>

                    `).join("")}

                </tbody>

            </table>

        </div>


        <div class="document-footer">

            <span>
                Всего архивных записей:
                ${PERMISSIONS_ARCHIVE.length}
            </span>

            <span>PER-025-01</span>

        </div>


        <div class="button-group">

            <button
                type="button"
                class="button button-secondary"
                data-page="analytics">

                ← Аналитические заключения

            </button>

            <button
                type="button"
                class="button button-secondary"
                data-page="correspondence">

                Переписка →

            </button>

        </div>

    `;


    // Открытие карточки разрешения

    $$("[data-permission-id]", container)

        .forEach(row => {

            row.addEventListener("click", () => {

                openPermissionDocument(
                    row.dataset.permissionId
                );

            });

        });
}


/* --------------------------------------------------
   21.2. Отображение засекреченных сведений
-------------------------------------------------- */

function renderPermissionValue(value) {

    if (value === null) {

        return `
            <span
                class="redacted"
                aria-label="Сведения засекречены">

                ████████████

            </span>
        `;
    }

    return escapeHTML(value);
}


/* --------------------------------------------------
   21.3. Формирование карточки разрешения
-------------------------------------------------- */

function openPermissionDocument(permissionId) {

    const item = PERMISSIONS_ARCHIVE.find(

        permission =>
            permission.id === permissionId

    );


    if (!item) {

        showNotification(
            "Разрешение не найдено."
        );

        return;
    }


    const fields = [

        ["Номер разрешения", item.id],

        ["Посетитель", item.visitor],

        ["Идентификатор посетителя", item.visitorId],

        ["Номер пропуска", item.pass],

        ["Зона посещения", item.location],

        [
            "Период действия",
            `${item.validFrom} — ${item.validTo}`
        ],

        ["Регистрация заявки", item.created],

        ["Согласование заявки", item.approved],

        ["Активация разрешения", item.activated],

        ["Инициатор", item.initiator],

        ["Ответственный сотрудник", item.confirmedBy],

        ["Тип посещения", item.visitType],

        ["Сопровождение", item.accompaniment],

        ["Основание допуска", item.basis],

        ["Статус разрешения", item.status]

    ];


    const content = `

        <article class="document">


            <header class="document-header">

                <div class="document-reference">

                    МАТЕРИАЛЫ СЛЕДСТВИЯ / №025

                </div>

                <div class="stamp">

                    ОГРАНИЧЕННЫЙ ДОСТУП

                </div>

                <h2
                    class="document-title"
                    style="margin-top: 16px;">

                    Индивидуальное разрешение

                </h2>

                <div class="document-subtitle">

                    ${item.id}

                </div>

            </header>


            <div class="document-body">

                <h3>Регистрационные сведения</h3>

                <table class="detail-table">

                    <tbody>

                        ${fields.map(([label, value]) => `

                            <tr>

                                <td>
                                    ${escapeHTML(label)}
                                </td>

                                <td>
                                    ${renderPermissionValue(value)}
                                </td>

                            </tr>

                        `).join("")}

                    </tbody>

                </table>


                <h3>Дополнительные сведения</h3>

                <p>

                    ${escapeHTML(item.notes)}

                </p>


                <div style="margin-top: 24px;">

                    <span class="stamp stamp-large">

                        ${escapeHTML(
                            item.status.toUpperCase()
                        )}

                    </span>

                </div>

            </div>


            <footer class="document-footer">

                <span>ДЕЛО №025</span>

                <span>${item.id}</span>

            </footer>


        </article>

    `;


    openModal(item.id, content);
}

/* ==================================================
   22. АРХИВ СЛУЖЕБНОЙ ПЕРЕПИСКИ
================================================== */

const CORRESPONDENCE_ARCHIVE = [

    {
        id: "COR-025-01",

        title: "Организация оценочных работ",

        messages: [

            {
                time: "11:12",

                sender: "Артур Миллер",

                text: `
                    Прошу подготовить документы
                    по двум договорам, оплата
                    по которым до настоящего
                    времени не поступила.
                `
            },

            {
                time: "11:48",

                sender: "Элизабет Блэквуд",

                text: `
                    Документы будут подготовлены
                    к вашему визиту.

                    Вопрос оплаты находится
                    на рассмотрении.
                `
            },

            {
                time: "18:52",

                sender: "Артур Миллер",

                text: `
                    Завершаю оценочные работы.

                    Перед уходом хотел бы
                    ознакомиться с финансовыми
                    документами.
                `
            },

            {
                time: "19:18",

                sender: "Элизабет Блэквуд",

                text: `
                    Документы оставлены
                    в моём кабинете.

                    Можете забрать их
                    перед уходом.
                `
            }

        ]
    },


    {
        id: "COR-025-02",

        title: "Условия хранения коллекции",

        messages: [

            {
                time: "10:15",

                sender: "Элизабет Блэквуд",

                text: `
                    Прошу повторно рассмотреть
                    действующие условия
                    индивидуального доступа
                    к хранилищу.

                    Считаю необходимым
                    пересмотреть установленный
                    порядок посещения.
                `
            },

            {
                time: "10:42",

                sender: "Служба администрации",

                text: `
                    Действующий порядок
                    утверждён владельцем коллекции.

                    Изменения могут быть внесены
                    исключительно на основании
                    его распоряжения.
                `
            },

            {
                time: "10:56",

                sender: "Элизабет Блэквуд",

                text: `
                    Прошу официально
                    зафиксировать мои возражения
                    относительно действующего
                    порядка доступа.
                `
            }

        ]
    },


    {
        id: "COR-025-03",

        title: "Индивидуальное посещение",

        messages: [

            {
                time: "17:12",

                sender: null,

                text: `
                    Необходимо организовать
                    индивидуальное посещение
                    хранилища после завершения
                    основного времени работы
                    коллекции.
                `
            },

            {
                time: "17:24",

                sender: "Служба администрации",

                text: `
                    Для оформления разрешения
                    необходимо указать зону
                    посещения и предполагаемый
                    временной интервал.
                `
            },

            {
                time: "17:31",

                sender: null,

                text: `
                    Хранилище №06.
                    Интервал с 19:40 до 20:00.

                    Сопровождение не требуется.

                    Прошу обеспечить
                    конфиденциальность
                    сведений о посетителе.
                `
            },

            {
                time: "18:12",

                sender: "Служба администрации",

                text: `
                    Разрешение PR-084 согласовано.

                    Активация будет выполнена
                    ответственным сотрудником
                    в установленное время.
                `
            },

            {
                time: "18:16",

                sender: null,

                text: `
                    Подтверждаю.

                    Остальные приготовления
                    выполню самостоятельно.

                    Дополнительных действий
                    от сотрудников коллекции
                    не требуется.
                `
            }

        ]
    },


    {
        id: "COR-025-04",

        title: "Служебные нарушения",

        messages: [

            {
                time: "14:05",

                sender: "Служба администрации",

                text: `
                    В ходе проверки выявлены
                    случаи несвоевременного
                    внесения записей
                    в служебный журнал.

                    Просим предоставить пояснения.
                `
            },

            {
                time: "14:28",

                sender: "Генри Уолтерс",

                text: `
                    Выявленные замечания устранены.

                    Нарушений установленного
                    порядка доступа
                    к помещениям коллекции
                    не зафиксировано.
                `
            },

            {
                time: "14:40",

                sender: "Служба администрации",

                text: `
                    В дальнейшем необходимо
                    фиксировать активацию
                    индивидуальных разрешений
                    непосредственно в момент
                    выполнения операции.
                `
            }

        ]
    }

];


/* ==================================================
   23. СЛУЖЕБНАЯ ПЕРЕПИСКА
================================================== */


/* --------------------------------------------------
   23.1. Формирование списка цепочек
-------------------------------------------------- */

function renderCorrespondenceArchive() {

    const container = $("#correspondence-content");

    if (!container) {
        return;
    }


    const totalMessages = CORRESPONDENCE_ARCHIVE
        .reduce(
            (total, thread) =>
                total + thread.messages.length,
            0
        );


    container.innerHTML = `

        <div class="notice">

            Представленные материалы являются
            извлечениями из архива служебной
            переписки.

            Отдельные сведения об участниках
            коммуникаций ограничены
            для распространения.

        </div>


        <div class="document-list">

            ${CORRESPONDENCE_ARCHIVE.map(item => {

                const firstMessage =
                    item.messages[0];

                const lastMessage =
                    item.messages[
                        item.messages.length - 1
                    ];

                return `

                    <button
                        type="button"
                        class="document-list-item"
                        data-correspondence-id="${item.id}">

                        <span>

                            <span class="document-reference">

                                ${item.id}

                            </span>

                            <span class="document-list-title">

                                ${escapeHTML(item.title)}

                            </span>

                            <span class="document-list-meta">

                                Сообщений:
                                ${item.messages.length}

                                /

                                ${firstMessage.time}
                                —
                                ${lastMessage.time}

                            </span>

                        </span>

                        <span class="mono accent small-text">

                            Открыть →

                        </span>

                    </button>

                `;

            }).join("")}

        </div>


        <div class="document-footer">

            <span>

                Всего цепочек:
                ${CORRESPONDENCE_ARCHIVE.length}

            </span>

            <span>

                Всего сообщений:
                ${totalMessages}

            </span>

        </div>


        <div class="button-group">

            <button
                type="button"
                class="button button-secondary"
                data-page="permissions">

                ← Реестр разрешений

            </button>

            <button
                type="button"
                class="button button-secondary"
                data-page="events">

                Журнал событий →

            </button>

        </div>

    `;


    // Обработчики открытия переписки

    $$("[data-correspondence-id]", container)

        .forEach(button => {

            button.addEventListener("click", () => {

                openCorrespondenceDocument(
                    button.dataset.correspondenceId
                );

            });

        });
}


/* --------------------------------------------------
   23.2. Формирование отдельной цепочки
-------------------------------------------------- */

function openCorrespondenceDocument(threadId) {

    const item = CORRESPONDENCE_ARCHIVE.find(

        thread => thread.id === threadId

    );


    if (!item) {

        showNotification(
            "Архивная переписка не найдена."
        );

        return;
    }


    const firstMessage = item.messages[0];

    const lastMessage =
        item.messages[item.messages.length - 1];


    const content = `

        <article class="document">


            <header class="document-header">

                <div class="document-reference">

                    МАТЕРИАЛЫ СЛЕДСТВИЯ / №025

                </div>

                <div class="stamp">

                    КОНФИДЕНЦИАЛЬНО

                </div>

                <h2
                    class="document-title"
                    style="margin-top: 16px;">

                    Извлечение из переписки

                </h2>

                <div class="document-subtitle">

                    ${item.id}

                </div>

            </header>


            <div class="document-body">


                <!-- Регистрационные сведения -->

                <table class="detail-table">

                    <tbody>

                        <tr>

                            <td>Тема переписки</td>

                            <td>
                                ${escapeHTML(item.title)}
                            </td>

                        </tr>

                        <tr>

                            <td>Количество сообщений</td>

                            <td>
                                ${item.messages.length}
                            </td>

                        </tr>

                        <tr>

                            <td>Временной интервал</td>

                            <td>

                                ${firstMessage.time}
                                —
                                ${lastMessage.time}

                            </td>

                        </tr>

                    </tbody>

                </table>


                <!-- Архив сообщений -->

                <h3>История сообщений</h3>

                <div class="correspondence-messages">

                    ${item.messages.map(message => `

                        <div class="message">

                            <div class="message-header">

                                <span class="message-sender">

                                    ${renderPermissionValue(
                                        message.sender
                                    )}

                                </span>

                                <span class="message-time">

                                    ${message.time}

                                </span>

                            </div>

                            <div class="message-text">

                                ${escapeHTML(message.text)}

                            </div>

                        </div>

                    `).join("")}

                </div>


                <div style="margin-top: 24px;">

                    <span class="stamp">

                        АРХИВНАЯ КОПИЯ

                    </span>

                </div>

            </div>


            <footer class="document-footer">

                <span>ДЕЛО №025</span>

                <span>${item.id}</span>

            </footer>


        </article>

    `;


    openModal(item.id, content);
}


/* ==================================================
   24. АРХИВ СИСТЕМНЫХ СОБЫТИЙ
================================================== */

const EVENTS_ARCHIVE = [

    {
        time: "17:04",
        source: "SYS-01",
        description: "Проверка состояния системы"
    },

    {
        time: "17:18",
        source: "CAB-03",
        description: "Обновление реестра экспонатов"
    },

    {
        time: "17:35",
        source: "PR-084",
        description: "Регистрация заявки"
    },

    {
        time: "17:48",
        source: "CAM-SYS",
        description: "Проверка видеоканалов"
    },

    {
        time: "18:00",
        source: "SYS-01",
        description: "Активация вечернего режима"
    },

    {
        time: "18:10",
        source: "PR-084",
        description: "Согласование заявки"
    },

    {
        time: "18:23",
        source: "CAB-03",
        description: "Сохранение изменений в реестре"
    },

    {
        time: "18:37",
        source: "ADM-01",
        description: "Проверка действующих пропусков"
    },

    {
        time: "18:54",
        source: "CAM-SYS",
        description: "Автоматическая архивация"
    },

    {
        time: "19:00",
        source: "SYS-01",
        description: "Завершение общего посещения"
    },

    {
        time: "19:12",
        source: "CAB-03",
        description: "Обновление учётной карточки"
    },

    {
        time: "19:25",
        source: "VC-1842",
        description: "Начало сеанса связи"
    },

    {
        time: "19:30",
        source: "CAB-03",
        description: "Контроль наличия объекта"
    },

    {
        time: "19:33",
        source: "SYS-01",
        description: "Проверка состояния терминалов"
    },

    {
        time: "19:40",
        source: "ADM-01",
        description: "Активация разрешения PR-084"
    },

    {
        time: "19:44",
        source: "PASS-07",
        description: "Регистрация входа в зону 06"
    },

    {
        time: "19:47",
        source: "SYS-01",
        description: "Проверка состояния оборудования"
    },

    {
        time: "19:51",
        source: "PASS-07",
        description: "Регистрация выхода из зоны 06"
    },

    {
        time: "19:56",
        source: "CAM-SYS",
        description: "Автоматическая архивация"
    },

    {
        time: "20:00",
        source: "CAB-03",
        description: "Повторный контроль объекта"
    },

    {
        time: "20:02",
        source: "VC-1842",
        description: "Завершение сеанса связи"
    },

    {
        time: "20:07",
        source: "ADM-01",
        description: "Запрос архивных сведений"
    },

    {
        time: "20:15",
        source: "SYS-01",
        description: "Регистрация происшествия"
    }

];


/* --------------------------------------------------
   24.1. Справочник системных идентификаторов
-------------------------------------------------- */

const EVENT_SOURCE_DIRECTORY = [

    {
        id: "SYS-XX",
        description: "Системный модуль"
    },

    {
        id: "CAB-XX",
        description: "Терминал служебного кабинета"
    },

    {
        id: "ADM-XX",
        description: "Административный терминал"
    },

    {
        id: "CAM-SYS",
        description: "Система видеонаблюдения"
    },

    {
        id: "PR-XXX",
        description: "Индивидуальное разрешение"
    },

    {
        id: "PASS-XX",
        description: "Идентификатор пропуска"
    },

    {
        id: "VC-XXXX",
        description: "Сеанс видеоконференции"
    }

];


/* ==================================================
   25. ЖУРНАЛ СОБЫТИЙ
================================================== */

function renderEventsArchive() {

    const container = $("#events-content");

    if (!container) {
        return;
    }


    const firstEvent = EVENTS_ARCHIVE[0];

    const lastEvent =
        EVENTS_ARCHIVE[EVENTS_ARCHIVE.length - 1];


    container.innerHTML = `


        <!-- Пояснение к архивной выгрузке -->

        <div class="notice">

            Журнал сформирован на основании
            регистрационных данных информационной
            системы частной коллекции.

            Записи представлены в хронологическом
            порядке без дополнительной классификации
            по значимости для расследования.

        </div>


        <!-- Параметры архивной выгрузки -->

        <article class="document">

            <div class="document-reference">

                ПАРАМЕТРЫ АРХИВНОЙ ВЫГРУЗКИ

            </div>

            <table class="detail-table">

                <tbody>

                    <tr>

                        <td>Идентификатор</td>

                        <td>LOG-025-01</td>

                    </tr>

                    <tr>

                        <td>Источник данных</td>

                        <td>
                            Информационная система
                            частной коллекции
                        </td>

                    </tr>

                    <tr>

                        <td>Интервал регистрации</td>

                        <td>

                            ${firstEvent.time}
                            —
                            ${lastEvent.time}

                        </td>

                    </tr>

                    <tr>

                        <td>Количество записей</td>

                        <td>
                            ${EVENTS_ARCHIVE.length}
                        </td>

                    </tr>

                    <tr>

                        <td>Порядок регистрации</td>

                        <td>Хронологический</td>

                    </tr>

                </tbody>

            </table>

        </article>


        <!-- Основная таблица событий -->

        <div class="table-wrapper">

            <table class="archive-table">

                <thead>

                    <tr>

                        <th>Время</th>

                        <th>Источник</th>

                        <th>Событие</th>

                    </tr>

                </thead>

                <tbody>

                    ${EVENTS_ARCHIVE.map(item => `

                        <tr>

                            <td style="white-space: nowrap;">

                                ${item.time}

                            </td>

                            <td style="white-space: nowrap;">

                                ${escapeHTML(item.source)}

                            </td>

                            <td>

                                ${escapeHTML(item.description)}

                            </td>

                        </tr>

                    `).join("")}

                </tbody>

            </table>

        </div>


        <!-- Сведения о количестве записей -->

        <div class="document-footer">

            <span>

                Всего записей:
                ${EVENTS_ARCHIVE.length}

            </span>

            <span>LOG-025-01</span>

        </div>


        <!-- Справочник идентификаторов -->

        <h2 class="section-heading">

            Системные идентификаторы

        </h2>

        <p class="page-description">

            Условные обозначения источников,
            используемые при регистрации событий.

        </p>

        <div class="table-wrapper">

            <table class="archive-table">

                <thead>

                    <tr>

                        <th>Обозначение</th>

                        <th>Назначение</th>

                    </tr>

                </thead>

                <tbody>

                    ${EVENT_SOURCE_DIRECTORY.map(item => `

                        <tr>

                            <td style="white-space: nowrap;">

                                ${escapeHTML(item.id)}

                            </td>

                            <td>

                                ${escapeHTML(item.description)}

                            </td>

                        </tr>

                    `).join("")}

                </tbody>

            </table>

        </div>


        <!-- Переход к следственному заданию -->

        <div class="button-group">

            <button
                type="button"
                class="button button-secondary"
                data-page="correspondence">

                ← Переписка

            </button>

            <button
                type="button"
                class="button button-primary"
                data-page="reconstruction">

                Перейти к реконструкции →

            </button>

        </div>

    `;
}

/* ==================================================
   26. КОНФИГУРАЦИЯ РЕКОНСТРУКЦИИ
================================================== */

const RECONSTRUCTION_EVENTS = [

    {
        id: "A",

        title: "Завершение посещения хранилища неизвестным лицом",

        time: "19:51",

        sources: ["016", "LOG-025-01"]
    },

    {
        id: "B",

        title: "Первоначальное обращение о предоставлении индивидуального доступа",

        time: "17:12",

        sources: ["COR-025-03"]
    },

    {
        id: "C",

        title: "Прибытие неизвестного посетителя в здание",

        time: "19:42",

        sources: ["012"]
    },

    {
        id: "D",

        title: "Последнее подтверждение наличия экспоната",

        time: "19:30",

        sources: [
            "002",
            "009",
            "016",
            "LOG-025-01"
        ]
    },

    {
        id: "E",

        title: "Регистрация заявки на индивидуальное посещение",

        time: "17:35",

        sources: [
            "PR-084",
            "LOG-025-01"
        ]
    },

    {
        id: "F",

        title: "Обнаружение отсутствия экспоната",

        time: "20:00",

        sources: ["002", "009"]
    },

    {
        id: "G",

        title: "Активация индивидуального разрешения",

        time: "19:40",

        sources: [
            "016",
            "PR-084",
            "LOG-025-01"
        ]
    },

    {
        id: "H",

        title: "Начало посещения хранилища неизвестным лицом",

        time: "19:44",

        sources: ["016", "LOG-025-01"]
    }

];


const RECONSTRUCTION_CORRECT_ORDER = [

    "B", "E", "D", "G",
    "C", "H", "A", "F"

];


/* --------------------------------------------------
   26.1. Доступные источники подтверждения
-------------------------------------------------- */

const RECONSTRUCTION_SOURCES = [

    ["002", "002 — Протокол происшествия"],

    ["007", "007 — Допрос Миллера"],

    ["008", "008 — Допрос Морриса"],

    ["009", "009 — Допрос Блэквуд"],

    ["010", "010 — Допрос Уолтерса"],

    ["011", "011 — План помещений"],

    ["012", "012 — Журнал посещений"],

    ["013", "013 — Кассовый чек"],

    ["014", "014 — Извлечение из переписки"],

    ["015", "015 — Отчёт о видеоконференции"],

    ["016", "016 — Журнал доступа"],

    ["ANA-025-01", "ANA-025-01 — Анализ записи кофейни"],

    ["ANA-025-02", "ANA-025-02 — Анализ записи приёмной"],

    ["ANA-025-03", "ANA-025-03 — Анализ видеоконференции"],

    ["ANA-025-04", "ANA-025-04 — Анализ записи поста охраны"],

    ["PR-081", "PR-081 — Разрешение"],

    ["PR-082", "PR-082 — Разрешение"],

    ["PR-083", "PR-083 — Разрешение"],

    ["PR-084", "PR-084 — Разрешение"],

    ["PR-085", "PR-085 — Разрешение"],

    ["COR-025-01", "COR-025-01 — Переписка"],

    ["COR-025-02", "COR-025-02 — Переписка"],

    ["COR-025-03", "COR-025-03 — Переписка"],

    ["COR-025-04", "COR-025-04 — Переписка"],

    ["LOG-025-01", "LOG-025-01 — Журнал событий"]

];


/* ==================================================
   27. СОСТОЯНИЕ РЕКОНСТРУКЦИИ
================================================== */

function initializeReconstructionState() {

    const validIds = RECONSTRUCTION_EVENTS.map(
        item => item.id
    );

    const savedOrder =
        progress.reconstruction.order;


    const validOrder =

        Array.isArray(savedOrder) &&

        savedOrder.length === validIds.length &&

        new Set(savedOrder).size === validIds.length &&

        savedOrder.every(
            id => validIds.includes(id)
        );


    // Перемешивание при первом открытии

    if (!validOrder) {

        let shuffled;

        do {

            shuffled = shuffleArray(validIds);

        } while (

            shuffled.join("") ===
            RECONSTRUCTION_CORRECT_ORDER.join("")

        );

        progress.reconstruction.order = shuffled;
    }


    // Инициализация ответов

    if (
        !progress.reconstruction.answers ||
        typeof progress.reconstruction.answers !== "object"
    ) {

        progress.reconstruction.answers = {};
    }


    validIds.forEach(id => {

        if (!progress.reconstruction.answers[id]) {

            progress.reconstruction.answers[id] = {

                time: "",

                source: ""

            };
        }

    });


    saveProgress();
}


/* ==================================================
   28. ФОРМИРОВАНИЕ ИНТЕРФЕЙСА
================================================== */


/* --------------------------------------------------
   28.1. Формирование списка источников
-------------------------------------------------- */

function renderReconstructionSources(selected) {

    return `

        <option value="">

            Выберите документ

        </option>

        ${RECONSTRUCTION_SOURCES.map(
            ([id, label]) => `

                <option
                    value="${escapeHTML(id)}"
                    ${selected === id ? "selected" : ""}>

                    ${escapeHTML(label)}

                </option>

            `
        ).join("")}

    `;
}


/* --------------------------------------------------
   28.2. Формирование карточки события
-------------------------------------------------- */

function renderReconstructionCard(id, index) {

    const item = RECONSTRUCTION_EVENTS.find(
        event => event.id === id
    );

    const answer =
        progress.reconstruction.answers[id];

    const completed =
        progress.reconstructionCompleted;

    const total =
        RECONSTRUCTION_EVENTS.length;


    return `

        <article
            class="reconstruction-card"
            data-event-id="${id}">


            <div class="event-position">

                ${String(index + 1).padStart(2, "0")}

            </div>


            <div class="event-title">

                ${escapeHTML(item.title)}

            </div>


            <div class="event-fields">


                <div class="form-group">

                    <label
                        class="form-label"
                        for="event-time-${id}">

                        Время события

                    </label>

                    <input
                        type="text"
                        id="event-time-${id}"
                        class="form-input"
                        data-answer-field="time"
                        data-answer-id="${id}"
                        placeholder="ЧЧ:ММ"
                        maxlength="5"
                        autocomplete="off"
                        value="${escapeHTML(answer.time)}"
                        ${completed ? "disabled" : ""}>

                </div>


                <div class="form-group">

                    <label
                        class="form-label"
                        for="event-source-${id}">

                        Источник подтверждения

                    </label>

                    <select
                        id="event-source-${id}"
                        class="form-select"
                        data-answer-field="source"
                        data-answer-id="${id}"
                        ${completed ? "disabled" : ""}>

                        ${renderReconstructionSources(
                            answer.source
                        )}

                    </select>

                </div>

            </div>


            <div class="event-controls">


                <button
                    type="button"
                    class="move-button"
                    data-move-id="${id}"
                    data-direction="-1"
                    aria-label="Переместить событие выше"
                    ${index === 0 || completed
                        ? "disabled"
                        : ""}>

                    ↑

                </button>


                <button
                    type="button"
                    class="move-button"
                    data-move-id="${id}"
                    data-direction="1"
                    aria-label="Переместить событие ниже"
                    ${index === total - 1 || completed
                        ? "disabled"
                        : ""}>

                    ↓

                </button>


            </div>


        </article>

    `;
}


/* --------------------------------------------------
   28.3. Формирование страницы реконструкции
-------------------------------------------------- */

function renderReconstructionArchive() {

    const container = $("#reconstruction-content");

    if (!container) {
        return;
    }


    initializeReconstructionState();


    container.innerHTML = `


        <div class="document">

            <div class="document-reference">

                REC-025-01 / СЛЕДСТВЕННОЕ ЗАДАНИЕ

            </div>

            <h2 class="document-title">

                Восстановление хронологии

            </h2>

            <div class="document-body">

                <p>

                    На основании собранных материалов
                    восстановите последовательность
                    событий, имеющих отношение
                    к расследуемому происшествию.

                </p>

                <div class="reconstruction-instructions">

                    <p>

                        01. Расположите события
                        в хронологическом порядке.

                    </p>

                    <p>

                        02. Укажите точное время
                        каждого события в формате ЧЧ:ММ.

                    </p>

                    <p>

                        03. Выберите документ,
                        подтверждающий указанное время.

                    </p>

                </div>

                <p class="muted small-text">

                    Допускается использование
                    как цифровых архивных материалов,
                    так и документов,
                    полученных в ходе расследования.

                </p>

            </div>

        </div>


        <div
            class="reconstruction-list"
            id="reconstruction-list">

        </div>


        <div
            class="form-feedback"
            id="reconstruction-feedback"
            role="status"
            aria-live="polite"
            hidden>

        </div>


        <div class="reconstruction-actions">

            <button
                type="button"
                id="check-reconstruction"
                class="button button-primary button-full">

                Проверить реконструкцию

            </button>

            <button
                type="button"
                class="button button-secondary button-full"
                data-page="home">

                Вернуться к материалам дела

            </button>

        </div>


        <div
            id="reconstruction-success"
            hidden>

        </div>


        <div class="document-footer">

            <span>ДЕЛО №025</span>

            <span>REC-025-01</span>

        </div>

    `;


    renderReconstructionList();

    initializeReconstructionHandlers();

    updateReconstructionInterface();
}


/* --------------------------------------------------
   28.4. Обновление списка событий
-------------------------------------------------- */

function renderReconstructionList() {

    const container = $("#reconstruction-list");

    if (!container) {
        return;
    }

    container.innerHTML =
        progress.reconstruction.order

            .map(
                (id, index) =>
                    renderReconstructionCard(id, index)
            )

            .join("");
}


/* ==================================================
   29. УПРАВЛЕНИЕ РЕКОНСТРУКЦИЕЙ
================================================== */


/* --------------------------------------------------
   29.1. Изменение порядка событий
-------------------------------------------------- */

function moveReconstructionEvent(id, direction) {

    if (progress.reconstructionCompleted) {
        return;
    }


    const order =
        progress.reconstruction.order;

    const currentIndex =
        order.indexOf(id);

    const targetIndex =
        currentIndex + direction;


    if (

        currentIndex < 0 ||

        targetIndex < 0 ||

        targetIndex >= order.length

    ) {

        return;
    }


    [order[currentIndex], order[targetIndex]] = [

        order[targetIndex],

        order[currentIndex]

    ];


    saveProgress();

    renderReconstructionList();

    hideReconstructionFeedback();


    // Сохранение позиции перемещаемой карточки

    const movedCard = document.querySelector(
        `[data-event-id="${id}"]`
    );

    if (movedCard) {

        movedCard.scrollIntoView({

            block: "nearest",

            behavior: "smooth"

        });

    }
}


/* --------------------------------------------------
   29.2. Сохранение ответов
-------------------------------------------------- */

function saveReconstructionAnswer(element) {

    if (progress.reconstructionCompleted) {
        return;
    }


    const id =
        element.dataset.answerId;

    const field =
        element.dataset.answerField;


    if (

        !progress.reconstruction.answers[id] ||

        !["time", "source"].includes(field)

    ) {

        return;
    }


    progress.reconstruction.answers[id][field] =
        element.value;


    saveProgress();

    hideReconstructionFeedback();
}


/* --------------------------------------------------
   29.3. Обработчики действий пользователя
-------------------------------------------------- */

function initializeReconstructionHandlers() {

    const container = $("#reconstruction-content");

    if (!container) {
        return;
    }


    // Делегирование событий:
    // обработчики сохраняются после перерисовки карточек

    container.onclick = event => {

        const moveButton = event.target.closest(
            "[data-move-id]"
        );


        if (moveButton && !moveButton.disabled) {

            moveReconstructionEvent(

                moveButton.dataset.moveId,

                Number(moveButton.dataset.direction)

            );

            return;
        }


        const checkButton = event.target.closest(
            "#check-reconstruction"
        );


        if (checkButton && !checkButton.disabled) {

            checkReconstruction();

        }

    };


    container.oninput = event => {

        const element = event.target;

        if (
            element.matches(
                'input[data-answer-field="time"]'
            )
        ) {

            saveReconstructionAnswer(element);

        }

    };


    container.onchange = event => {

        const element = event.target;

        if (
            element.matches("[data-answer-field]")
        ) {

            saveReconstructionAnswer(element);

        }

    };
}


/* ==================================================
   30. ПРОВЕРКА РЕКОНСТРУКЦИИ
================================================== */


/* --------------------------------------------------
   30.1. Нормализация времени
-------------------------------------------------- */

function normalizeReconstructionTime(value) {

    const text = String(value ?? "").trim();

    const match = text.match(
        /^(\d{1,2}):(\d{2})$/
    );


    if (!match) {
        return "";
    }


    const hours = Number(match[1]);

    const minutes = Number(match[2]);


    if (

        hours < 0 ||
        hours > 23 ||
        minutes < 0 ||
        minutes > 59

    ) {

        return "";
    }


    return (

        String(hours).padStart(2, "0") +

        ":" +

        String(minutes).padStart(2, "0")

    );
}


/* --------------------------------------------------
   30.2. Проверка правильности решения
-------------------------------------------------- */

function checkReconstruction() {

    if (progress.reconstructionCompleted) {
        return;
    }


    const order =
        progress.reconstruction.order;

    const answers =
        progress.reconstruction.answers;


    // Проверка заполненности

    const allFilled = RECONSTRUCTION_EVENTS.every(

        item => {

            const answer = answers[item.id];

            return (

                answer &&

                normalizeReconstructionTime(answer.time) !== "" &&

                answer.source !== ""

            );
        }

    );


    if (!allFilled) {

        showReconstructionFeedback(

            "Необходимо указать корректное время " +
            "и источник подтверждения для каждого события.",

            false

        );

        return;
    }


    // Проверка последовательности

    const correctOrder =

        order.join("") ===
        RECONSTRUCTION_CORRECT_ORDER.join("");


    // Проверка времени и источников

    const correctAnswers =
        RECONSTRUCTION_EVENTS.every(item => {

            const answer = answers[item.id];

            const correctTime =

                normalizeReconstructionTime(answer.time) ===
                item.time;

            const correctSource =

                item.sources.includes(answer.source);


            return correctTime && correctSource;

        });


    // Ошибка без раскрытия неверных ответов

    if (!correctOrder || !correctAnswers) {

        showReconstructionFeedback(

            "Реконструкция не подтверждена. " +
            "Представленные сведения содержат " +
            "несоответствия материалам расследования. " +
            "Необходимо повторно изучить доказательства.",

            false

        );

        return;
    }


    // Успешное завершение

    unlockAccess(1);

    renderReconstructionList();

    updateReconstructionInterface();

    showNotification(
        "Реконструкция подтверждена. Уровень доступа повышен."
    );


    const successBlock = $("#reconstruction-success");

    if (successBlock) {

        successBlock.scrollIntoView({

            behavior: "smooth",

            block: "start"

        });

    }
}


/* --------------------------------------------------
   30.3. Сообщения о результатах проверки
-------------------------------------------------- */

function showReconstructionFeedback(message, success) {

    const feedback = $("#reconstruction-feedback");

    if (!feedback) {
        return;
    }

    feedback.textContent = message;

    feedback.classList.toggle(
        "success",
        success
    );

    feedback.hidden = false;
}


function hideReconstructionFeedback() {

    const feedback = $("#reconstruction-feedback");

    if (feedback) {

        feedback.hidden = true;

    }
}


/* --------------------------------------------------
   30.4. Интерфейс завершённой реконструкции
-------------------------------------------------- */

function updateReconstructionInterface() {

    const completed =
        progress.reconstructionCompleted;

    const checkButton =
        $("#check-reconstruction");

    const successBlock =
        $("#reconstruction-success");


    if (checkButton) {

        checkButton.disabled = completed;

        checkButton.hidden = completed;

    }


    if (!successBlock) {
        return;
    }


    if (!completed) {

        successBlock.hidden = true;

        return;
    }


    hideReconstructionFeedback();


    successBlock.innerHTML = `

        <article class="document">

            <div class="document-reference">

                REC-025-01 / РЕЗУЛЬТАТ ПРОВЕРКИ

            </div>

            <h2 class="document-title">

                Реконструкция подтверждена

            </h2>

            <div class="document-body">

                <p>

                    Представленная последовательность
                    событий соответствует
                    материалам расследования.

                </p>

                <p>

                    В ходе сопоставления материалов
                    обнаружен дополнительный документ,
                    ранее недоступный для изучения.

                </p>

                <div style="margin-top: 24px;">

                    <span class="stamp stamp-large stamp-success">

                        УРОВЕНЬ ДОСТУПА ПОВЫШЕН

                    </span>

                </div>

            </div>

            <div class="button-group">

                <button
                    type="button"
                    class="button button-primary button-full"
                    data-page="classified">

                    Открыть закрытые материалы →

                </button>

            </div>

        </article>

    `;


    successBlock.hidden = false;
}

/* ==================================================
   31. ЗАКРЫТЫЕ АРХИВНЫЕ МАТЕРИАЛЫ
================================================== */

const CLASSIFIED_ARCHIVE = [

    {
        id: "ACT-025-01",

        title: "Акт передачи экспоната",

        description: "Документ особой секретности"
    },

    {
        id: "MEM-025-01",

        title: "Дополнительное заключение следствия",

        description: "Результаты повторного анализа"
    }

];


/* ==================================================
   32. СТРАНИЦА ЗАКРЫТЫХ МАТЕРИАЛОВ
================================================== */

function renderClassifiedArchive() {

    const container = $("#dynamic-pages");

    if (!container) {
        return;
    }


    // Удаление предыдущей версии страницы

    const existingPage = $("#page-classified");

    if (existingPage) {

        existingPage.remove();

    }


    // До завершения реконструкции
    // страница не создаётся

    if (!progress.reconstructionCompleted) {
        return;
    }


    const page = document.createElement("section");

    page.id = "page-classified";

    page.className = "page";

    page.hidden = true;


    page.innerHTML = `

        <div class="page-heading">

            <div class="document-meta">

                <span>АРХИВ / УРОВЕНЬ ДОСТУПА 02</span>

                <span class="stamp">

                    ДОСТУП РАЗРЕШЁН

                </span>

            </div>

            <h1>Закрытые материалы</h1>

            <p class="page-description">

                Дополнительные документы,
                обнаруженные в результате
                реконструкции событий.

            </p>

        </div>


        <div class="notice">

            Ограничения на просмотр дополнительных
            материалов сняты на основании
            подтверждённой реконструкции событий.

        </div>


        <div class="document-list">

            ${CLASSIFIED_ARCHIVE.map(item => `

                <button
                    type="button"
                    class="document-list-item"
                    data-classified-id="${item.id}">

                    <span>

                        <span class="document-reference">

                            ${item.id}

                        </span>

                        <span class="document-list-title">

                            ${escapeHTML(item.title)}

                        </span>

                        <span class="document-list-meta">

                            ${escapeHTML(item.description)}

                        </span>

                    </span>

                    <span class="mono accent small-text">

                        Открыть →

                    </span>

                </button>

            `).join("")}

        </div>


        <div class="button-group">

            <button
                type="button"
                class="button button-secondary"
                data-page="reconstruction">

                ← Реконструкция событий

            </button>

            <button
                type="button"
                class="button button-primary"
                data-page="surveillance">

                Продолжить расследование →

            </button>

        </div>


        <div class="document-footer">

            <span>ДЕЛО №025</span>

            <span>ОСОБАЯ СЕКРЕТНОСТЬ</span>

        </div>

    `;


    container.appendChild(page);


    // Обработчики открытия документов

    $$("[data-classified-id]", page)

        .forEach(button => {

            button.addEventListener("click", () => {

                const id = button.dataset.classifiedId;

                if (id === "ACT-025-01") {

                    openTransferAct();

                } else if (id === "MEM-025-01") {

                    openAdditionalConclusion();

                }

            });

        });
}


/* ==================================================
   33. СОДЕРЖАНИЕ ЗАКРЫТЫХ ДОКУМЕНТОВ
================================================== */


/* --------------------------------------------------
   33.1. Акт передачи экспоната
-------------------------------------------------- */

function openTransferAct() {

    if (!canAccessPage("classified")) {
        return;
    }


    const fields = [

        ["Объект передачи", "Экспонат №025"],

        ["Наименование объекта", null],

        ["Передающая сторона", "Субъект Y"],

        ["Получающая сторона", "Субъект X"],

        ["Основание передачи", "Предварительная договорённость"],

        ["Подготовительные мероприятия", "Завершены"],

        ["Местонахождение объекта", "Засекречено"],

        ["Дата исполнения", "Не зафиксирована"],

        ["Время исполнения", "Не зафиксировано"],

        ["Подтверждение получения", "Отсутствует"]

    ];


    const content = `

        <article class="document">


            <header class="document-header">

                <div class="document-reference">

                    МАТЕРИАЛЫ СЛЕДСТВИЯ / №025

                </div>

                <div class="stamp">

                    ОСОБАЯ СЕКРЕТНОСТЬ

                </div>

                <h2
                    class="document-title"
                    style="margin-top: 16px;">

                    Акт передачи экспоната

                </h2>

                <div class="document-subtitle">

                    ACT-025-01

                </div>

            </header>


            <div class="document-body">

                <table class="detail-table">

                    <tbody>

                        ${fields.map(([label, value]) => `

                            <tr>

                                <td>

                                    ${escapeHTML(label)}

                                </td>

                                <td>

                                    ${renderPermissionValue(value)}

                                </td>

                            </tr>

                        `).join("")}

                    </tbody>

                </table>


                <p>

                    Объект предварительно
                    подготовлен к передаче.

                    Местонахождение объекта
                    подлежит раскрытию
                    после завершения процедуры
                    идентификации получающей стороны.

                </p>


                <p>

                    Передача считается состоявшейся
                    исключительно после фактического
                    получения объекта субъектом X.

                </p>


                <div class="signature-grid">

                    <div>

                        <div class="signature-line"></div>

                        <div class="signature-caption">

                            Передающая сторона

                        </div>

                    </div>

                    <div>

                        <div class="signature-line"></div>

                        <div class="signature-caption">

                            Получающая сторона

                        </div>

                    </div>

                </div>


                <div style="
                    margin: 32px 0 16px;
                    text-align: center;
                ">

                    <span class="stamp stamp-large">

                        ОЖИДАЕТСЯ

                    </span>

                </div>

            </div>


            <footer class="document-footer">

                <span>ДЕЛО №025</span>

                <span>ACT-025-01</span>

            </footer>


        </article>

    `;


    openModal("ACT-025-01", content);
}


/* --------------------------------------------------
   33.2. Дополнительное заключение следствия
-------------------------------------------------- */

function openAdditionalConclusion() {

    if (!canAccessPage("classified")) {
        return;
    }


    const content = `

        <article class="document">


            <header class="document-header">

                <div class="document-reference">

                    МАТЕРИАЛЫ СЛЕДСТВИЯ / №025

                </div>

                <div class="stamp">

                    ОСОБАЯ СЕКРЕТНОСТЬ

                </div>

                <h2
                    class="document-title"
                    style="margin-top: 16px;">

                    Дополнительное заключение следствия

                </h2>

                <div class="document-subtitle">

                    MEM-025-01

                </div>

            </header>


            <div class="document-body">


                <h3>Результаты повторного анализа</h3>


                <p>

                    В результате сопоставления
                    архивных материалов выявлено
                    существенное несоответствие.

                </p>


                <p>

                    Первоначальная версия расследования
                    основывалась на реконструированных
                    обстоятельствах предполагаемого
                    происшествия.

                </p>


                <p>

                    Документального подтверждения
                    фактического присвоения экспоната
                    не обнаружено.

                </p>


                <p>

                    Собранные материалы описывают
                    подготовленный сценарий событий,
                    окончательное исполнение которого
                    ещё не состоялось.

                </p>


                <div
                    class="notice"
                    style="
                        margin: 28px 0;
                        text-align: center;
                        padding: 24px 16px;
                    ">

                    <div
                        class="mono muted small-text"
                        style="margin-bottom: 12px;">

                        УСТАНОВЛЕННОЕ ОБСТОЯТЕЛЬСТВО

                    </div>

                    <h2
                        style="
                            color: var(--color-accent);
                            margin: 0;
                            line-height: 1.5;
                        ">

                        Расследуемое преступление
                        ещё не совершено.

                    </h2>

                </div>


                <div style="margin: 24px 0;">

                    <span class="stamp stamp-large">

                        ПОДЛЕЖИТ ПЕРЕСМОТРУ

                    </span>

                </div>


                <h3>Дальнейшие действия</h3>


                <p>

                    Обнаружены дополнительные материалы.

                    В распоряжении следствия имеются
                    результаты наблюдения, проведённого
                    за пределами частной коллекции.

                </p>


                <p>

                    Установлено, что субъекты X и Y
                    связаны с одной и той же территорией.

                </p>


                <p>

                    Для продолжения расследования
                    необходимо идентифицировать места,
                    зафиксированные на фотографиях,
                    и обнаружить связанные с ними
                    материалы.

                </p>


                <div class="button-group">

                    <button
                        type="button"
                        class="button button-primary button-full"
                        data-page="surveillance">

                        Открыть материалы наблюдения →

                    </button>

                </div>


            </div>


            <footer class="document-footer">

                <span>ДЕЛО №025</span>

                <span>MEM-025-01</span>

            </footer>


        </article>

    `;


    openModal("MEM-025-01", content);
}

/* ==================================================
   34. АРХИВ НАРУЖНОГО НАБЛЮДЕНИЯ
================================================== */

const SURVEILLANCE_ARCHIVE = [

    {
        id: "OBS-025-01",
        file: "obs_025_01.png",
        number: "01"
    },

    {
        id: "OBS-025-02",
        file: "obs_025_02.png",
        number: "02"
    },

    {
        id: "OBS-025-03",
        file: "obs_025_03.png",
        number: "03"
    },

    {
        id: "OBS-025-04",
        file: "obs_025_04.png",
        number: "04"
    }

];


/* ==================================================
   35. СТРАНИЦА НАРУЖНОГО НАБЛЮДЕНИЯ
================================================== */

function renderSurveillanceArchive() {

    const container = $("#dynamic-pages");

    if (!container) {
        return;
    }


    const existingPage = $("#page-surveillance");

    if (existingPage) {

        existingPage.remove();

    }


    // Проверка уровня доступа

    if (!progress.reconstructionCompleted) {
        return;
    }


    const page = document.createElement("section");

    page.id = "page-surveillance";

    page.className = "page";

    page.hidden = true;


    page.innerHTML = `

        <div class="page-heading">

            <div class="document-meta">

                <span>OBS / 025</span>

                <span class="stamp">

                    КОНФИДЕНЦИАЛЬНО

                </span>

            </div>

            <h1>Наружное наблюдение</h1>

            <p class="page-description">

                Фотоматериалы, полученные
                в ходе наблюдения за пределами
                частной коллекции.

            </p>

        </div>


        <article class="document">

            <div class="document-reference">

                СЛЕДСТВЕННОЕ ЗАДАНИЕ

            </div>

            <h2 class="document-title">

                Установление мест наблюдения

            </h2>

            <div class="document-body">

                <p>

                    Установлено, что субъекты X и Y
                    связаны с одной и той же территорией.

                </p>

                <p>

                    В ходе наблюдения получены
                    четыре фотографических материала.

                    Точное местоположение
                    зафиксированных объектов
                    не установлено.

                </p>

                <p>

                    Идентифицируйте места,
                    зафиксированные на фотографиях,
                    и обнаружьте связанные с ними
                    материалы.

                </p>

                <p class="muted small-text">

                    Порядок изучения фотоматериалов
                    не имеет значения.

                    Для увеличения изображения
                    нажмите на фотографию.

                </p>

            </div>

        </article>


        <div class="surveillance-grid">

            ${SURVEILLANCE_ARCHIVE.map(item => `

                <button
                    type="button"
                    class="surveillance-card"
                    data-surveillance-id="${item.id}"
                    aria-label="Открыть фотоматериал ${item.number}">

                    <img
                        class="surveillance-photo"
                        src="${CONFIG.assets.surveillance}${item.file}"
                        alt="Архивный фотоматериал ${item.number}"
                        loading="lazy">

                    <span class="surveillance-caption">

                        <span class="surveillance-reference">

                            ${item.id}

                        </span>

                        <span class="muted small-text">

                            Место не установлено

                        </span>

                        <span class="mono accent small-text">

                            Увеличить ↗

                        </span>

                    </span>

                </button>

            `).join("")}

        </div>


        <article class="document">

            <div class="document-reference">

                ДАЛЬНЕЙШИЕ ДЕЙСТВИЯ

            </div>

            <div class="document-body">

                <p>

                    После обнаружения всех материалов
                    сопоставьте полученные сведения
                    с результатами сравнительных
                    исследований и архивными документами.

                </p>

                <p>

                    На основании собранных доказательств
                    установите личности субъектов X и Y.

                </p>

            </div>

        </article>


        <div class="button-group">

            <button
                type="button"
                class="button button-secondary"
                data-page="classified">

                ← Закрытые материалы

            </button>

            <button
                type="button"
                class="button button-primary"
                data-page="identification">

                Перейти к идентификации →

            </button>

        </div>


        <div class="document-footer">

            <span>ДЕЛО №025</span>

            <span>ФОТОАРХИВ / 4 МАТЕРИАЛА</span>

        </div>

    `;


    container.appendChild(page);


    // Обработчики открытия фотографий

    $$("[data-surveillance-id]", page)

        .forEach(button => {

            button.addEventListener("click", () => {

                openSurveillancePhoto(
                    button.dataset.surveillanceId
                );

            });

        });


    // Обработка отсутствующих изображений

    $$("img", page).forEach(image => {

        image.addEventListener("error", () => {

            console.error(
                "Фотоматериал недоступен:",
                image.getAttribute("src")
            );

            image.alt =
                "Архивный фотоматериал недоступен";

        });

    });
}


/* ==================================================
   36. ПРОСМОТР ФОТОМАТЕРИАЛОВ
================================================== */

function openSurveillancePhoto(photoId) {

    if (!canAccessPage("surveillance")) {
        return;
    }


    const item = SURVEILLANCE_ARCHIVE.find(

        photo => photo.id === photoId

    );


    if (!item) {

        showNotification(
            "Фотоматериал не найден."
        );

        return;
    }


    const content = `

        <article class="document surveillance-document">

            <header class="document-header">

                <div class="document-reference">

                    МАТЕРИАЛЫ СЛЕДСТВИЯ / №025

                </div>

                <div class="stamp">

                    КОНФИДЕНЦИАЛЬНО

                </div>

                <h2
                    class="document-title"
                    style="margin-top: 16px;">

                    Фотоматериал №${item.number}

                </h2>

                <div class="document-subtitle">

                    ${item.id}

                </div>

            </header>


            <div class="surveillance-enlarged">

                <img
                    src="${CONFIG.assets.surveillance}${item.file}"
                    alt="Увеличенный фотоматериал ${item.number}">

            </div>


            <table class="detail-table">

                <tbody>

                    <tr>

                        <td>Идентификатор</td>

                        <td>${item.id}</td>

                    </tr>

                    <tr>

                        <td>Тип материала</td>

                        <td>Фотографическое наблюдение</td>

                    </tr>

                    <tr>

                        <td>Местоположение</td>

                        <td>Не установлено</td>

                    </tr>

                    <tr>

                        <td>Статус</td>

                        <td>Требуется идентификация</td>

                    </tr>

                </tbody>

            </table>


            <footer class="document-footer">

                <span>ДЕЛО №025</span>

                <span>${item.id}</span>

            </footer>

        </article>

    `;


    openModal(item.id, content);
}

/* ==================================================
   37. КОНФИГУРАЦИЯ ИДЕНТИФИКАЦИИ
================================================== */

const IDENTIFICATION_ANSWERS = {

    subjectX: "Казаров Кирилл",

    pass: "07",

    shoeSize: "46",

    subjectY: "Алексеева Екатерина",

    evidence: "HW-025-Y",

    crimeStatus: "pending"

};


const CRIME_STATUS_OPTIONS = [

    {
        value: "committed",
        label: "Преступление совершено"
    },

    {
        value: "pending",
        label: "Преступление ещё не совершено"
    },

    {
        value: "not-planned",
        label: "Преступление не планировалось"
    },

    {
        value: "unknown",
        label: "Недостаточно доказательств"
    }

];


/* ==================================================
   38. СОСТОЯНИЕ ИДЕНТИФИКАЦИИ
================================================== */

function initializeIdentificationState() {

    if (
        !progress.identification ||
        typeof progress.identification !== "object"
    ) {

        progress.identification = {};

    }


    const fields = [

        "subjectX",
        "pass",
        "shoeSize",
        "subjectY",
        "evidence",
        "crimeStatus"

    ];


    fields.forEach(field => {

        if (
            typeof progress.identification[field]
            !== "string"
        ) {

            progress.identification[field] = "";

        }

    });


    saveProgress();
}


/* ==================================================
   39. СТРАНИЦА ИДЕНТИФИКАЦИИ
================================================== */


/* --------------------------------------------------
   39.1. Формирование поля ввода
-------------------------------------------------- */

function renderIdentificationField(
    field,
    label,
    placeholder,
    inputMode = "text"
) {

    const value =
        progress.identification[field] || "";

    const completed =
        progress.identificationCompleted;


    return `

        <div class="form-group">

            <label
                class="form-label"
                for="identification-${field}">

                ${escapeHTML(label)}

            </label>

            <input
                type="text"
                id="identification-${field}"
                class="form-input"
                data-identification-field="${field}"
                inputmode="${inputMode}"
                autocomplete="off"
                spellcheck="false"
                placeholder="${escapeHTML(placeholder)}"
                value="${escapeHTML(value)}"
                ${completed ? "disabled" : ""}>

        </div>

    `;
}


/* --------------------------------------------------
   39.2. Формирование страницы
-------------------------------------------------- */

function renderIdentificationArchive() {

    const container = $("#dynamic-pages");

    if (!container) {
        return;
    }


    const existingPage = $("#page-identification");

    if (existingPage) {

        existingPage.remove();

    }


    if (!progress.reconstructionCompleted) {
        return;
    }


    initializeIdentificationState();


    const completed =
        progress.identificationCompleted;


    const page = document.createElement("section");

    page.id = "page-identification";

    page.className = "page";

    page.hidden = true;


    page.innerHTML = `

        <div class="page-heading">

            <div class="document-meta">

                <span>IDN-025-01</span>

                <span class="stamp">

                    СЛЕДСТВЕННОЕ ЗАДАНИЕ

                </span>

            </div>

            <h1>Идентификация субъектов</h1>

            <p class="page-description">

                Установление личностей участников
                расследуемого происшествия.

            </p>

        </div>


        <article class="document">

            <div class="document-reference">

                ПОРЯДОК ПРОВЕДЕНИЯ ИДЕНТИФИКАЦИИ

            </div>

            <div class="document-body">

                <p>

                    На основании собранных доказательств
                    необходимо установить личности
                    субъектов X и Y,
                    а также определить фактический
                    статус расследуемого происшествия.

                </p>

                <p>

                    Представленное заключение должно
                    соответствовать архивным сведениям,
                    результатам сравнительных исследований
                    и материалам наружного наблюдения.

                </p>

            </div>

        </article>


        <form
            class="archive-form"
            id="identification-form"
            novalidate>


            <!-- Субъект X -->

            <div class="form-section">

                <h2 class="form-section-title">

                    01 / Субъект X

                </h2>

                ${renderIdentificationField(

                    "subjectX",

                    "Имя и фамилия",

                    "Введите имя и фамилию"

                )}

                ${renderIdentificationField(

                    "pass",

                    "Номер пропуска",

                    "Введите номер пропуска",

                    "numeric"

                )}

                ${renderIdentificationField(

                    "shoeSize",

                    "Фактический размер обуви (EUR)",

                    "Введите размер обуви",

                    "numeric"

                )}

            </div>


            <!-- Субъект Y -->

            <div class="form-section">

                <h2 class="form-section-title">

                    02 / Субъект Y

                </h2>

                ${renderIdentificationField(

                    "subjectY",

                    "Имя и фамилия",

                    "Введите имя и фамилию"

                )}

                ${renderIdentificationField(

                    "evidence",

                    "Идентификатор рукописного доказательства",

                    "Введите идентификатор"

                )}

            </div>


            <!-- Статус происшествия -->

            <div class="form-section">

                <h2 class="form-section-title">

                    03 / Статус происшествия

                </h2>

                <p class="muted small-text">

                    Выберите заключение,
                    соответствующее установленным
                    обстоятельствам.

                </p>

                ${CRIME_STATUS_OPTIONS.map(item => `

                    <label class="radio-option">

                        <input
                            type="radio"
                            name="crime-status"
                            data-identification-field="crimeStatus"
                            value="${item.value}"
                            ${
                                progress.identification.crimeStatus
                                === item.value
                                    ? "checked"
                                    : ""
                            }
                            ${completed ? "disabled" : ""}>

                        <span>

                            ${escapeHTML(item.label)}

                        </span>

                    </label>

                `).join("")}

            </div>


            <!-- Результат проверки -->

            <div
                class="form-feedback"
                id="identification-feedback"
                role="status"
                aria-live="polite"
                hidden>

            </div>


            <div class="button-group">

                <button
                    type="submit"
                    id="check-identification"
                    class="button button-primary button-full"
                    ${completed ? "hidden disabled" : ""}>

                    Представить заключение

                </button>

                <button
                    type="button"
                    class="button button-secondary button-full"
                    data-page="surveillance">

                    ← Материалы наружного наблюдения

                </button>

            </div>

        </form>


        <div
            id="identification-success"
            hidden>

        </div>


        <div class="document-footer">

            <span>ДЕЛО №025</span>

            <span>IDN-025-01</span>

        </div>

    `;


    container.appendChild(page);


    initializeIdentificationHandlers();

    updateIdentificationInterface();
}


/* --------------------------------------------------
   39.3. Сохранение промежуточных ответов
-------------------------------------------------- */

function initializeIdentificationHandlers() {

    const form = $("#identification-form");

    if (!form) {
        return;
    }


    function saveAnswer(event) {

        if (progress.identificationCompleted) {
            return;
        }


        const element = event.target;

        const field =
            element.dataset.identificationField;


        if (!field) {
            return;
        }


        if (
            element.type === "radio" &&
            !element.checked
        ) {

            return;

        }


        progress.identification[field] =
            element.value;


        saveProgress();


        const feedback =
            $("#identification-feedback");

        if (feedback) {

            feedback.hidden = true;

        }
    }


    form.addEventListener("input", saveAnswer);

    form.addEventListener("change", saveAnswer);


    form.addEventListener("submit", event => {

        event.preventDefault();

        checkIdentification();

    });
}


/* ==================================================
   40. ПРОВЕРКА ИДЕНТИФИКАЦИИ
================================================== */


/* --------------------------------------------------
   40.1. Нормализация имени
-------------------------------------------------- */

function normalizeIdentificationName(value) {

    return String(value ?? "")

        .trim()

        .toLowerCase()

        .replace(/ё/g, "е")

        .split(/\s+/)

        .filter(Boolean)

        .sort()

        .join(" ");
}


/* --------------------------------------------------
   40.2. Нормализация идентификатора
-------------------------------------------------- */

function normalizeIdentificationEvidence(value) {

    return String(value ?? "")

        .trim()

        .toUpperCase()

        .replace(/[–—−]/g, "-")

        .replace(/\s+/g, "");
}


/* --------------------------------------------------
   40.3. Проверка ответов
-------------------------------------------------- */

function checkIdentification() {

    if (progress.identificationCompleted) {
        return;
    }


    const answers =
        progress.identification;


    const requiredFields = [

        "subjectX",

        "pass",

        "shoeSize",

        "subjectY",

        "evidence",

        "crimeStatus"

    ];


    const allFilled = requiredFields.every(

        field =>
            String(answers[field] ?? "").trim() !== ""

    );


    if (!allFilled) {

        showIdentificationFeedback(

            "Необходимо заполнить все поля заключения."

        );

        return;
    }


    // Проверка личности субъекта X

    const correctSubjectX =

        normalizeIdentificationName(
            answers.subjectX
        )

        ===

        normalizeIdentificationName(
            IDENTIFICATION_ANSWERS.subjectX
        );


    // Проверка номера пропуска

    const correctPass =

        ["07", "7"].includes(
            answers.pass.trim()
        );


    // Проверка размера обуви

    const correctShoeSize =

        answers.shoeSize.trim()

        ===

        IDENTIFICATION_ANSWERS.shoeSize;


    // Проверка личности субъекта Y

    const correctSubjectY =

        normalizeIdentificationName(
            answers.subjectY
        )

        ===

        normalizeIdentificationName(
            IDENTIFICATION_ANSWERS.subjectY
        );


    // Проверка вещественного доказательства

    const correctEvidence =

        normalizeIdentificationEvidence(
            answers.evidence
        )

        ===

        IDENTIFICATION_ANSWERS.evidence;


    // Проверка статуса преступления

    const correctCrimeStatus =

        answers.crimeStatus

        ===

        IDENTIFICATION_ANSWERS.crimeStatus;


    const correct =

        correctSubjectX &&

        correctPass &&

        correctShoeSize &&

        correctSubjectY &&

        correctEvidence &&

        correctCrimeStatus;


    if (!correct) {

        showIdentificationFeedback(

            "Идентификация не подтверждена. " +

            "Представленное заключение содержит " +

            "несоответствия материалам расследования. " +

            "Необходимо повторно изучить доказательства."

        );

        return;
    }


    // Успешное завершение

    progress.identificationCompleted = true;

    saveProgress();

    unlockAccess(2);

    updateIdentificationInterface();


    showNotification(

        "Личности установлены. Уровень доступа повышен."

    );


    const successBlock =
        $("#identification-success");

    if (successBlock) {

        successBlock.scrollIntoView({

            behavior: "smooth",

            block: "start"

        });

    }
}


/* --------------------------------------------------
   40.4. Сообщение об ошибке
-------------------------------------------------- */

function showIdentificationFeedback(message) {

    const feedback =
        $("#identification-feedback");

    if (!feedback) {
        return;
    }


    feedback.textContent = message;

    feedback.classList.remove("success");

    feedback.hidden = false;
}


/* --------------------------------------------------
   40.5. Интерфейс успешной идентификации
-------------------------------------------------- */

function updateIdentificationInterface() {

    const completed =
        progress.identificationCompleted;


    const form =
        $("#identification-form");

    const checkButton =
        $("#check-identification");

    const feedback =
        $("#identification-feedback");

    const successBlock =
        $("#identification-success");


    if (form) {

        $$("[data-identification-field]", form)

            .forEach(element => {

                element.disabled = completed;

            });
    }


    if (checkButton) {

        checkButton.hidden = completed;

        checkButton.disabled = completed;

    }


    if (!successBlock) {
        return;
    }


    if (!completed) {

        successBlock.hidden = true;

        return;
    }


    if (feedback) {

        feedback.hidden = true;

    }


    successBlock.innerHTML = `

        <article class="document">

            <div class="document-reference">

                IDN-025-01 / РЕЗУЛЬТАТ ПРОВЕРКИ

            </div>

            <h2 class="document-title">

                Личности установлены

            </h2>

            <div class="document-body">

                <p>

                    Представленное заключение
                    соответствует материалам расследования.

                </p>

                <p>

                    Ограничения на просмотр
                    личных дел сняты.

                </p>

                <div style="margin: 24px 0;">

                    <span class="stamp stamp-large stamp-success">

                        ИДЕНТИФИКАЦИЯ ЗАВЕРШЕНА

                    </span>

                </div>

            </div>

            <div class="button-group">

                <button
                    type="button"
                    class="button button-primary button-full"
                    data-page="dossiers">

                    Открыть личные дела →

                </button>

            </div>

        </article>

    `;


    successBlock.hidden = false;
}

/* ==================================================
   41. ЛИЧНЫЕ ДЕЛА СУБЪЕКТОВ
================================================== */

const DOSSIERS_ARCHIVE = [

    {
        id: "DOS-025-05",

        number: "05",

        portrait: "portrait_025_05.png",

        name: "Казаров Кирилл",

        fields: [

            ["Дата рождения", "09.12.2001"],

            ["Возраст", "25 лет"],

            ["Идентификатор", "Субъект X"],

            ["Регистрационный код", "VIS-07"]

        ],

        role: `
            Предполагаемый непосредственный
            исполнитель преступления.
            Конечный получатель экспоната №025.
        `,

        circumstances: [

            `
                Личность подтверждена результатами
                сравнительного исследования
                вещественных доказательств,
                архивными сведениями и материалами
                наружного наблюдения.
            `

        ],

        notes: `
            Субъекту предстоит совершить действие,
            необходимое для завершения
            подготовленного сценария.

            Мотив окончательно не установлен.
        `,

        stamp: "ЛИЧНОСТЬ УСТАНОВЛЕНА"

    },


    {
        id: "DOS-025-06",

        number: "06",

        portrait: "portrait_025_06.png",

        name: "Алексеева Екатерина",

        fields: [

            ["Дата рождения", "02.10.2001"],

            ["Возраст", "25 лет"],

            ["Идентификатор", "Субъект Y"],

            ["Связь с субъектом X", "Совместное проживание"],

            ["Степень причастности", "Организатор"]

        ],

        role: `
            Инициатор и организатор
            предполагаемого преступления.
        `,

        circumstances: [

            "Разработала план преступления.",

            "Организовала подготовительные мероприятия.",

            "Обеспечила размещение экспоната в защищённом месте.",

            "Подготовила материалы, необходимые для завершения операции."

        ],

        notes: `
            Действия субъекта Y носили
            преднамеренный характер.

            Подготовка осуществлялась
            без ведома субъекта X.
        `,

        stamp: "ПРИЧАСТНОСТЬ ПОДТВЕРЖДЕНА"

    }

];


/* ==================================================
   42. ФОРМИРОВАНИЕ ЛИЧНОГО ДЕЛА
================================================== */

function renderDossier(item) {

    return `

        <article class="dossier">


            <header class="dossier-header">

                <div class="document-reference">

                    МАТЕРИАЛЫ СЛЕДСТВИЯ / №025

                </div>

                <div class="stamp">

                    ОСОБАЯ СЕКРЕТНОСТЬ

                </div>

                <h2 class="document-title">

                    Личное дело №${item.number}

                </h2>

                <div class="document-subtitle">

                    ${item.id}

                </div>

            </header>


            <!-- Идентификационные сведения -->

            <div class="dossier-identity">


                <div class="dossier-photo-block">

                    <img
                        class="dossier-portrait"
                        src="${CONFIG.assets.portraits}${item.portrait}"
                        alt="Фотография субъекта">

                    <div class="dossier-photo-caption">

                        ФОТО №025-${item.number}

                    </div>

                </div>


                <div class="dossier-details">

                    <h3 class="dossier-name">

                        ${escapeHTML(item.name)}

                    </h3>


                    ${item.fields.map(([label, value]) => `

                        <div class="dossier-field">

                            <div class="dossier-field-label">

                                ${escapeHTML(label)}

                            </div>

                            <div class="dossier-field-value">

                                ${escapeHTML(value)}

                            </div>

                        </div>

                    `).join("")}

                </div>


            </div>


            <!-- Роль в происшествии -->

            <section class="dossier-section">

                <h3>Роль в происшествии</h3>

                <p>

                    ${escapeHTML(item.role)}

                </p>

            </section>


            <!-- Установленные обстоятельства -->

            <section class="dossier-section">

                <h3>Установленные обстоятельства</h3>

                ${
                    item.circumstances.length === 1

                    ? `

                        <p>

                            ${escapeHTML(
                                item.circumstances[0]
                            )}

                        </p>

                    `

                    : `

                        <ul>

                            ${item.circumstances.map(text => `

                                <li>

                                    ${escapeHTML(text)}

                                </li>

                            `).join("")}

                        </ul>

                    `
                }

            </section>


            <!-- Особые сведения -->

            <section class="dossier-section">

                <h3>Особые сведения</h3>

                <p>

                    ${escapeHTML(item.notes)}

                </p>

            </section>


            <!-- Итоговый статус -->

            <div class="dossier-status">

                <span class="stamp stamp-large">

                    ${escapeHTML(item.stamp)}

                </span>

            </div>


            <footer class="document-footer">

                <span>ДЕЛО №025</span>

                <span>${item.id}</span>

            </footer>


        </article>

    `;
}


/* ==================================================
   43. СТРАНИЦА ЛИЧНЫХ ДЕЛ
================================================== */

function renderDossiersArchive() {

    const container = $("#dynamic-pages");

    if (!container) {
        return;
    }


    const existingPage = $("#page-dossiers");

    if (existingPage) {

        existingPage.remove();

    }


    // Доступ только после идентификации

    if (
        !progress.reconstructionCompleted ||
        !progress.identificationCompleted
    ) {

        return;

    }


    const page = document.createElement("section");

    page.id = "page-dossiers";

    page.className = "page";

    page.hidden = true;


    page.innerHTML = `


        <div class="page-heading">

            <div class="document-meta">

                <span>DOS / 025</span>

                <span class="stamp">

                    ОСОБАЯ СЕКРЕТНОСТЬ

                </span>

            </div>

            <h1>Личные дела</h1>

            <p class="page-description">

                Личности участников расследуемого
                происшествия установлены.

            </p>

        </div>


        <div class="notice">

            На основании подтверждённого
            заключения об идентификации
            ограничения на просмотр
            персональных материалов сняты.

        </div>


        <div class="dossier-grid">

            ${DOSSIERS_ARCHIVE.map(item =>

                renderDossier(item)

            ).join("")}

        </div>


        <article class="document">

            <div class="document-reference">

                ДАЛЬНЕЙШИЕ ДЕЙСТВИЯ

            </div>

            <h2 class="document-title">

                Заключительный этап расследования

            </h2>

            <div class="document-body">

                <p>

                    Личности участников установлены.

                    Обстоятельства подготовки
                    преступления восстановлены.

                </p>

                <p>

                    В распоряжении следствия имеется
                    заключительный документ,
                    содержащий сведения,
                    необходимые для завершения операции.

                </p>

            </div>

        </article>


        <div class="button-group">

            <button
                type="button"
                class="button button-secondary"
                data-page="identification">

                ← Заключение об идентификации

            </button>

            <button
                type="button"
                class="button button-primary"
                data-page="final">

                Перейти к завершению расследования →

            </button>

        </div>


        <div class="document-footer">

            <span>ДЕЛО №025</span>

            <span>ПЕРСОНАЛЬНЫЕ МАТЕРИАЛЫ</span>

        </div>

    `;


    container.appendChild(page);


    // Контроль загрузки фотографий

    $$("img", page).forEach(image => {

        image.addEventListener("error", () => {

            console.error(

                "Фотография недоступна:",

                image.getAttribute("src")

            );

            image.alt = "Фотография недоступна";

        });

    });
}

/* ==================================================
   44. КОНТРОЛЬНЫЕ ПАРАМЕТРЫ
================================================== */

const FINAL_PARAMETERS = [

    {
        number: "01",

        title: "Доступ",

        description: `
            Последняя цифра пропуска,
            использованного субъектом X
            для индивидуального посещения
            хранилища.
        `
    },

    {
        number: "02",

        title: "Физический признак",

        description: `
            Последняя цифра фактического
            размера обуви субъекта X
            по европейской системе измерения.
        `
    },

    {
        number: "03",

        title: "Хронология",

        description: `
            Порядковый номер события,
            соответствующего завершению
            посещения хранилища субъектом X,
            в подтверждённой реконструкции.
        `
    },

    {
        number: "04",

        title: "Идентификация",

        description: `
            Последняя цифра года рождения
            субъекта X.
        `
    }

];


/* ==================================================
   45. ФИНАЛЬНЫЕ ДОКУМЕНТЫ
================================================== */


/* --------------------------------------------------
   45.1. План окончательной реализации
-------------------------------------------------- */

function renderFinalPlan() {

    return `

        <article class="document final-document">

            <header class="document-header">

                <div class="document-reference">

                    МАТЕРИАЛЫ СЛЕДСТВИЯ / №025

                </div>

                <div class="stamp">

                    ОСОБАЯ СЕКРЕТНОСТЬ

                </div>

                <div class="final-heading">

                    <h2>

                        ИДЕАЛЬНОЕ ПРЕСТУПЛЕНИЕ

                    </h2>

                    <div class="document-subtitle">

                        ПЛАН ОКОНЧАТЕЛЬНОЙ РЕАЛИЗАЦИИ

                    </div>

                </div>

            </header>


            <div class="document-body">

                <p>

                    Подготовительные мероприятия
                    завершены.

                    Личности участников установлены.

                    Все необходимые условия соблюдены.

                </p>

                <p>

                    Для завершения операции субъекту X
                    необходимо самостоятельно получить
                    экспонат №025.

                </p>

                <p>

                    Доступ к экспонату защищён
                    четырьмя контрольными параметрами.

                </p>


                <div class="final-parameters">

                    ${FINAL_PARAMETERS.map(item => `

                        <div class="control-parameter">

                            <div class="parameter-number">

                                ${item.number}

                            </div>

                            <div class="parameter-content">

                                <h3 class="parameter-title">

                                    ${escapeHTML(item.title)}

                                </h3>

                                <p class="parameter-description">

                                    ${escapeHTML(item.description)}

                                </p>

                            </div>

                        </div>

                    `).join("")}

                </div>


                <div class="final-code-block">

                    <div class="document-reference">

                        КОД ДОСТУПА К ЭКСПОНАТУ

                    </div>

                    <div class="code-display">

                        <span class="code-cell">?</span>

                        <span class="code-cell">?</span>

                        <span class="code-cell">?</span>

                        <span class="code-cell">?</span>

                    </div>

                    <div class="stamp stamp-large">

                        ОЖИДАЕТСЯ ИСПОЛНЕНИЕ

                    </div>

                </div>

            </div>


            <footer class="document-footer">

                <span>ДЕЛО №025</span>

                <span>FIN-025-01</span>

            </footer>

        </article>

    `;
}


/* --------------------------------------------------
   45.2. Местонахождение экспоната
-------------------------------------------------- */

function renderFinalLocation() {

    return `

        <article class="document location-document">

            <header class="document-header">

                <div class="document-reference">

                    ЗАСЕКРЕЧЕННЫЕ СВЕДЕНИЯ / LOC-025

                </div>

                <h2 class="document-title">

                    Местонахождение экспоната

                </h2>

            </header>


            <div class="document-body">

                <p>

                    Экспонат размещён на территории
                    совместного проживания
                    субъектов X и Y.

                </p>

                <p>

                    Тайник находится в зоне,
                    предназначенной для хранения
                    личных вещей организатора.

                </p>

                <p>

                    Здесь предметы одежды занимают
                    строго вертикальное положение,
                    а складки считаются
                    нежелательным явлением.

                </p>

                <p>

                    Субъект X, согласно материалам
                    наблюдения, подобным принципам
                    организации быта особого значения
                    не придаёт.

                </p>


                <div class="final-location-status">

                    <span class="stamp stamp-large">

                        ОПЕРАЦИЯ ГОТОВА К ИСПОЛНЕНИЮ

                    </span>

                    <p>

                        Получение экспоната считается
                        моментом совершения преступления.

                    </p>

                </div>

            </div>


            <footer class="document-footer">

                <span>ДЕЛО №025</span>

                <span>LOC-025</span>

            </footer>

        </article>

    `;
}


/* ==================================================
   46. ФИНАЛЬНАЯ СТРАНИЦА
================================================== */

function renderFinalArchive() {

    const container = $("#dynamic-pages");

    if (!container) {
        return;
    }


    const existingPage = $("#page-final");

    if (existingPage) {

        existingPage.remove();

    }


    // Доступ только после идентификации

    if (
        !progress.reconstructionCompleted ||
        !progress.identificationCompleted
    ) {

        return;

    }


    const page = document.createElement("section");

    page.id = "page-final";

    page.className = "page";

    page.hidden = true;


    page.innerHTML = `

        <div class="page-heading">

            <div class="document-meta">

                <span>FIN / 025</span>

                <span class="stamp">

                    ОСОБАЯ СЕКРЕТНОСТЬ

                </span>

            </div>

            <h1>Завершение расследования</h1>

            <p class="page-description">

                Заключительные материалы дела №025.

            </p>

        </div>


        ${renderFinalPlan()}


        ${renderFinalLocation()}


        <div class="button-group">

            <button
                type="button"
                class="button button-secondary"
                data-page="dossiers">

                ← Личные дела

            </button>

            <button
                type="button"
                class="button button-secondary"
                data-page="home">

                Вернуться в архив

            </button>

        </div>


        <div class="document-footer">

            <span>ДЕЛО №025</span>

            <span>ОЖИДАЕТСЯ ИСПОЛНЕНИЕ</span>

        </div>

    `;


    container.appendChild(page);
}
