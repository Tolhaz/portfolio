document.addEventListener('DOMContentLoaded', () => {

    const matrix = document.getElementById('matrix');

    // L'animation n'est jouée qu'une fois par session
    if (sessionStorage.getItem('animationSeen') === 'true') {
        skipAnimationAndShowContent();
        return;
    }
    sessionStorage.setItem('animationSeen', 'true');

    /***** Réglages *****/
    const CHARACTERS = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲンガギグゲゴザジズゼゾダヂヅデドバビブベボパピプペポ';
    const NAME = 'Tom Vaillant';
    const RAIN_COLOR = '#008000';
    const SPAWN_INTERVAL = 150;        // ms entre deux vagues de caractères
    const SPAWN_DURATION = 2500;       // ms pendant lesquelles de nouvelles vagues partent
    const SCRAMBLE_DURATION = 4500;    // ms pendant lesquelles une lettre posée change de caractère
    const SCRAMBLE_STEP = 100;         // ms entre deux changements
    const END_DELAY = 1500;            // ms d'affichage du nom complet avant le contenu

    const isSmallScreen = window.matchMedia('(max-width: 768px)').matches;
    const isTouch = window.matchMedia('(hover: none)').matches;

    // Tous les caractères ont la même taille (un peu plus grands qu'avant : 16px)
    const FONT_SIZE = isSmallScreen ? 20 : 19;
    const COLUMN_WIDTH = isSmallScreen ? 21 : 18;
    const FONT = `600 ${FONT_SIZE}px "Anonymous Pro", monospace`;
    // Part des colonnes où il pleut : toutes sur téléphone (peu de colonnes, un trou se verrait)
    const RAIN_COLUMN_SHARE = isSmallScreen ? 1 : 0.9;

    /***** Canvas : un seul élément et une seule boucle, au lieu d'un <div> animé par caractère *****/
    const canvas = document.createElement('canvas');
    matrix.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    let width, height, nameStartX, nameY, gridOffsetX;

    function layout() {
        width = window.innerWidth;
        height = window.innerHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        canvas.style.width = width + 'px';
        canvas.style.height = height + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        nameStartX = (width - NAME.length * COLUMN_WIDTH) / 2;
        // Grille centrée qui couvre toute la largeur (pas de bande vide sur un bord)
        gridOffsetX = (width - Math.ceil(width / COLUMN_WIDTH) * COLUMN_WIDTH) / 2;
        nameY = height / 2;
    }
    layout();
    window.addEventListener('resize', layout);

    const randomChar = () => CHARACTERS.charAt(Math.floor(Math.random() * CHARACTERS.length));
    const random = (min, max) => min + Math.random() * (max - min);

    // Colonnes de pluie tirées au hasard
    const columnCount = Math.ceil(width / COLUMN_WIDTH);
    const rainColumns = Array.from({ length: columnCount }, (_, i) => i);
    for (let i = rainColumns.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [rainColumns[i], rainColumns[j]] = [rainColumns[j], rainColumns[i]];
    }
    rainColumns.length = Math.floor(columnCount * RAIN_COLUMN_SHARE);

    // drops : caractères qui tombent. letter = -1 pour la pluie, sinon l'indice de la lettre du nom visée
    const drops = [];
    const letters = NAME.split('').map(final => ({ final, char: '', landedAt: null, lastSwap: 0 }));

    function spawnWave() {
        for (const column of rainColumns) {
            drops.push({ column, letter: -1, y: -20, speed: random(3, 13), char: randomChar() });
        }
        letters.forEach((letter, index) => {
            if (letter.landedAt === null) {
                drops.push({ column: 0, letter: index, y: -40, speed: random(3, 8), char: randomChar() });
            }
        });
    }

    const letterX = index => nameStartX + (index + 0.5) * COLUMN_WIDTH;

    function draw() {
        ctx.clearRect(0, 0, width, height);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = FONT;
        ctx.fillStyle = RAIN_COLOR;

        // Pluie, et caractères qui tombent vers les lettres du nom (même style)
        for (const drop of drops) {
            const x = drop.letter === -1
                ? gridOffsetX + drop.column * COLUMN_WIDTH + COLUMN_WIDTH / 2
                : letterX(drop.letter);
            ctx.fillText(drop.char, x, drop.y);
        }

        // Lettres posées : vert vif avec un halo, pour que le nom se lise bien
        ctx.fillStyle = '#00ff41';
        ctx.shadowColor = 'rgba(0, 255, 65, 0.7)';
        ctx.shadowBlur = 12;
        letters.forEach((letter, index) => {
            if (letter.landedAt !== null) {
                ctx.fillText(letter.char, letterX(index), nameY);
            }
        });
        ctx.shadowBlur = 0;
    }

    let finished = false;
    let lastTime = performance.now();
    const startTime = lastTime;
    let nextSpawn = startTime;
    let endAt = null;

    function frame(now) {
        if (finished) return;

        // dt borné : après un onglet en arrière-plan, pas de saut brutal
        const step = Math.min(now - lastTime, 32) / 16.67;
        lastTime = now;

        while (nextSpawn <= now && nextSpawn - startTime < SPAWN_DURATION) {
            spawnWave();
            nextSpawn += SPAWN_INTERVAL;
        }

        for (let i = drops.length - 1; i >= 0; i--) {
            const drop = drops[i];
            drop.y += drop.speed * step;

            if (drop.letter !== -1) {
                const letter = letters[drop.letter];
                if (letter.landedAt === null && drop.y >= nameY) {
                    letter.landedAt = now;
                    letter.char = drop.char;
                    letter.lastSwap = now;
                }
            }

            // Retrait sans décaler le tableau : on remplace par le dernier élément
            if (drop.y > height + 40) {
                drops[i] = drops[drops.length - 1];
                drops.pop();
            }
        }

        for (const letter of letters) {
            if (letter.landedAt === null) continue;
            if (now - letter.landedAt >= SCRAMBLE_DURATION) {
                letter.char = letter.final;
            } else if (now - letter.lastSwap >= SCRAMBLE_STEP) {
                letter.char = randomChar();
                letter.lastSwap = now;
            }
        }

        if (endAt === null && letters.every(l => l.landedAt !== null && now - l.landedAt >= SCRAMBLE_DURATION)) {
            endAt = now + END_DELAY;
        }

        draw();

        if (endAt !== null && now >= endAt) {
            fadeToContent();
            return;
        }
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    /***** Passer l'animation *****/
    const skipHint = document.createElement('p');
    skipHint.id = 'matrix-hint';
    skipHint.textContent = isTouch ? "Touchez l'écran pour passer" : 'Cliquez ou appuyez sur Entrée pour passer';
    document.body.appendChild(skipHint);

    function onKey(e) {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
            fadeToContent();
        }
    }
    document.addEventListener('click', fadeToContent);
    document.addEventListener('keydown', onKey);

    function fadeToContent() {
        if (finished) return;
        finished = true;

        document.removeEventListener('click', fadeToContent);
        document.removeEventListener('keydown', onKey);
        window.removeEventListener('resize', layout);
        skipHint.remove();

        matrix.style.transition = 'opacity 0.3s ease';
        matrix.style.opacity = '0';

        setTimeout(() => {
            matrix.style.display = 'none';
            matrix.innerHTML = '';
            window.scrollTo({ top: 0 });
            showContent();
        }, 300);
    }

    /***** Apparition du contenu *****/
    function showContent() {
        setTimeout(() => {
            const sections = document.querySelectorAll('main section');
            const footer = document.querySelector('footer');
            const header = document.querySelector('header');

            sections.forEach((section, index) => {
                setTimeout(() => {
                    section.classList.add('visible');
                }, index * 200);
            });

            setTimeout(() => {
                footer.classList.add('visible');
                header.classList.add('visible');
            }, sections.length * 200);
        }, 100);
    }

    // Affiche directement le contenu, sans animation
    function skipAnimationAndShowContent() {
        matrix.style.display = 'none';

        document.querySelector('header').classList.add('visible');
        document.querySelectorAll('main section').forEach(section => {
            section.classList.add('visible');
        });
        document.querySelector('footer').classList.add('visible');
    }
});
