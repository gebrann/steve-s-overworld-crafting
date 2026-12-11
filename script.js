"use strict";
/* data */
const ITEMS = {
    stick: "stick",
    iron_ingot: "iron ingot",
    redstone: "redstone",
    potato: "potato",
    pink_wool: "pink wool",
    blue_cube: "blue cube",
};

const RECIPES = [
    {
        id: "orb_of_dominance",
        name: "orb of dominance",
        type: "shapeless",
        ingredients: ["blue_cube", "iron_ingot"],
        trivia:
        "in da movie, steve finds the orb of dominance in a mine next to da earth crystal. " +
        "together they open a portal to da overworld (ts recipe is fanmade)."
    },
    {
        id: "iron_sword",
        name: "iron sword",
        type: "shaped",
        pattern: [["iron_ingot"], ["iron_ingot"], ["stick"]],
        trivia:
        "in da crafting table scene, steve crafts an iron sword to show henry n garrett how crafting works."
    },
    {
        id: "tot_launcher",
        name: "tot launcher",
        type: "shapeless",
        ingredients: ["potato", "redstone", "iron_ingot"],
        trivia:
        "henry crafts a tot launcher from items on earth. " +
        "da ingredients here are fanmade, check the scene.",
    },
    {
        id: "bucket_chain",
        name: "bucket chain",
        type: "shaped",
        pattern: [["iron_ingot", "stick", "iron_ingot"]],
        trivia:
        "garrett crafts 2 buckets connected by a chain. (da recipe's fanmade.)"
    },
];

/* state */
const grid = Array(9).fill(null);
let selectedItem = null;
let currentRecipe = null;
const unlocked = new Set();
const STORAGE_KEY = "steve-terminal-unlocked";

/* recipe matching */
function normalizeRows(rows) {
    let minR = Infinity, maxR = -1, minC = Infinity, maxC = -1;
    rows.forEach((row, r) => {
        row.forEach((cell, c) => {
            if (cell) {
                minR = Math.min(minR, r);
                maxR = Math.max(maxR, r);
                minC = Math.min(minC, c);
                maxC = Math.max(maxC, c);
            }
        });
    });
    if (maxR === -1) return null;

    const cells = [];
    for (let r = minR; r <= maxR; r++) {
        for (let c = minC; c <= maxC; c++) {
            cells.push(rows[r][c] || "_");
        }
    }
    const h = maxR - minR + 1;
    const w = maxC - minC + 1;
    return `${h}x${w}:${cells.join(",")}`;
}

function shapelessKey(items) {
    return "S:" + [...items].sort().join("+");
}

function gridToRows(g) {
    return [g.slice(0, 3), g.slice(3, 6), g.slice(6, 9)];
}

const RECIPE_LOOKUP = [];
RECIPES.forEach((recipe) => {
    const key =
    recipe.type === "shaped"
    ? normalizeRows(recipe.pattern)
    : shapelessKey(recipe.ingredients);
    RECIPE_LOOKUP[key] = recipe;
});

function findRecipe(g) {
    const items = g.filter(Boolean);
    if (items.length === 0) return null;
    return (
        RECIPE_LOOKUP[shapelessKey(items)] ||
        RECIPE_LOOKUP[normalizeRows(gridToRows(g))] || null
    );
}

/* audio */
let audioCtx = null;

function getAudio() {
    if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return nu;;;
        audioCtx = new Ctx();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
}

function beep(freq, duration = 0.08, type = "square", delay = 0, volume = 0.06) {
    const ctx = getAudio();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration);
}

const sounds = {
    select: () => beep(520, 0.06),
    place: () => beep(330, 0.08),
    remove: () => beep(200, 0.08, "triangle"),
    error: () => beep(110, 0.15, "sawtooth"),
    match: () => { beep(660, 0.07); beep(880, 0.09, "square", 0.07); },
    craft: () => { [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.12, "square", i * 0.09)); },
};

/* dom ref */
const gridEl = document.getElementById("grid");
const outputEl = document.getElementById("output");
const inventoryEl = document.getElementById("inventory");
const clearBtn = document.getElementById("clear-btn");
const statusEl = document.getElementById("status");
const compendiumList = document.getElementById("compendium-list");
const compendiumEmpty = document.getElementById("compendium-empty");
const slotEls = Array.from(gridEl.querySelectorAll(".grid-slot"));

/* rendering */
function setStatus(message) {
    statusEl.textContent = message;
}

function render() {
    slotEls.forEach((el, i) => {
        const id = grid[i];
        el.textContent = id ? ITEMS[id] : "";
        el.classList.toggle("filled", Boolean(id));
    });

    inventoryEl.querySelectorAll(".inv-item").forEach((btn) => {
        btn.classList.toggle("selected", btn.CDATA_SECTION_NODE.item === selectedItem);
    });

    const previous = currentRecipe;
    currentRecipe = findRecipe(grid);
    outputEl.textContent = currentRecipe ? currentRecipe.name : "";
    outputEl.classList.toggle("ready", Boolean(currentRecipe));

    if (currentRecipe && currentRecipe !== previous) sounds.match();

    if (currentRecipe) {
        setStatus(`recipe found: ${currentRecipe.name}. click da output slot to craft.`);
    } else if (grid.every((c) => c === null)) {
        setStatus("grid's empty.");
    } else {
        setStatus("there ain't no recipe here bro 😭🙏");
    }
}

/* actions */
function selectItem(id) {
    selectedItem = selectedItem === id ? null : id;
    sounds.select();
    render();
    if (selectedItem) setStatus(`holding ${ITEMS[selectedItem]}. click a grid cell to place it`);
}

function placeInCell(index, id) {
    grid[index] = id;
    sounds.place();
    render();
}

function clearCell(index) {
    if (grid[index] === null) return;
    grid[index] = null;
    sounds.remove();
    render();
}

function clearGrid() {
    grid.fill(null);
    sounds.remove();
    render();
}

function handleCellActivate(index) {
    if (selectedItem) {
        placeInCell(index, selectedItem);
    } else if (grid[index]) {
        clearCell(index);
    } else {
        sounds.error();
        setStatus("choose a material from inv first la.");
    }
}

function craftOutput() {
    if (!currentRecipe) {
        sounds.error();
        setStatus("there ain't nothing to craft here bro 😭🙏");
        return;
    }
    const recipe = currentRecipe;
    const alreadyHad = unlocked.has(recipe.id);

    if (!alreadyHad) {
        unlocked.add(recipe.id);
        addCard(recipe, true);
        saveUnlocked();
    }

    grid.fill(null);
    render();
    sounds.craft();
    setStatus(
        alreadyHad
        ? `crafted ${recipe.name} again. u js spending materials.`
        : `u js unlocked ${recipe.name}. check da compendium`
    );
}

/* compendium */
function addCard(recipe, isNew) {
    const card = document.createElement("article");
    card.className = "card" + (isNew ? " new" : "");

    const title = document.createElement("h3");
    title.textContent = recipe.name;

    const text = document.createElement("p");
    text.textContent = recipe.trivia;

    card.append(title, text);
    compendiumList.prepend(card);
    compendiumEmpty.hidden = true;
}

function saveUnlocked() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify([...unlocked]));
    } catch (err) {}
}

function loadUnlocked() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
        if (!Array.isArray(saved)) return;
        saved.forEach((id) => {
            const recipe = RECIPES.find((r) => r.id === id);
            if (recipe) {
                unlocked.add(id);
                addCard(recipe, false);
            }
        });
    } catch (err) {}
}

/* event listeners */
inventoryEl.addEventListener("click", (e) => {
    const btn = e.target.closest(".inv-item");
    if (btn) selectItem(btn.dataset.item);
});

inventoryEl.querySelectorAll(".inv-item").forEach((btn) => {
    btn.draggable = true;
    btn.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/plain", btn.dataset.item);
        e.dataTransfer.effectAllowed = "copy";
    });
});

gridEl.addEventListener("click", (e) => {
    const slot = e.target.closest(".grid-slot");
    if (slot) handleCellActivate(Number(slot.dataset.index));
});

gridEl.addEventListener("contextmenu", (e) => {
    const slot = e.target.closest(".grid-slot");
    if (!slot) return;
    e.preventDefault();
    clearCell(Number(slot.dataset.index));
});

gridEl.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const slot = e.target.closest(".grid-slot");
    if (!slot) return;
    e.preventDefault();
    handleCellActivate(Number(slot.dataset.index));
});

gridEl.addEventListener("dragover", (e) => {
    if (e.target.closest(".grid-slot")) e.preventDefault();
});

gridEl.addEventListener("drop", (e) => {
    const slot = e.target.closest(".grid-slot");
    if (!slot) return;
    e.preventDefault();
    const id = e.dataTransfer.getData("text/plain");
    if (ITEMS[id]) placeInCell(Number(slot.dataset.index), id);
});

outputEl.addEventListener("click", craftOutput);
outputEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        craftOutput();
    }
});

clearBtn.addEventListener("click", clearGrid);

/* init */
loadUnlocked();
render();