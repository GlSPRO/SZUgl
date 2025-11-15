const supplierCountInput = document.getElementById("supplier-count");
const consumerCountInput = document.getElementById("consumer-count");
const costGrid = document.getElementById("cost-grid");
const supplyGrid = document.getElementById("supply-grid");
const demandGrid = document.getElementById("demand-grid");
const delayInput = document.getElementById("delay-input");
const demoButton = document.getElementById("demo-button");
const form = document.getElementById("transport-form");
const messageBox = document.getElementById("message-box");
const balanceInfo = document.getElementById("balance-info");
const stepLabel = document.getElementById("step-label");
const tableContainer = document.getElementById("table-container");
const summary = document.getElementById("summary");
const solveButton = document.querySelector("button.primary");

const demoData = {
    supply: [15, 25, 10],
    demand: [5, 15, 15, 15],
    costs: [
        [2, 3, 1, 4],
        [3, 2, 5, 9],
        [4, 6, 2, 5],
    ],
};

let isAnimating = false;

function clampDimension(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) {
        return 1;
    }
    return Math.min(6, Math.max(1, Math.round(number)));
}

function createInput(minValue = 0) {
    const input = document.createElement("input");
    input.type = "number";
    input.min = String(minValue);
    input.step = "1";
    input.placeholder = "0";
    return input;
}

function buildDynamicFields(data) {
    const suppliers = clampDimension(supplierCountInput.value);
    const consumers = clampDimension(consumerCountInput.value);
    supplierCountInput.value = suppliers;
    consumerCountInput.value = consumers;

    costGrid.style.gridTemplateColumns = `repeat(${consumers}, minmax(60px, 1fr))`;
    costGrid.innerHTML = "";
    for (let i = 0; i < suppliers; i += 1) {
        for (let j = 0; j < consumers; j += 1) {
            const input = createInput(0);
            const value = data?.costs?.[i]?.[j];
            if (value !== undefined) {
                input.value = value;
            }
            costGrid.appendChild(input);
        }
    }

    supplyGrid.innerHTML = "";
    supplyGrid.style.gridTemplateColumns = `repeat(${suppliers}, minmax(70px, 1fr))`;
    for (let i = 0; i < suppliers; i += 1) {
        const input = createInput(1);
        const value = data?.supply?.[i];
        if (value !== undefined) {
            input.value = value;
        }
        supplyGrid.appendChild(input);
    }

    demandGrid.innerHTML = "";
    demandGrid.style.gridTemplateColumns = `repeat(${consumers}, minmax(70px, 1fr))`;
    for (let i = 0; i < consumers; i += 1) {
        const input = createInput(1);
        const value = data?.demand?.[i];
        if (value !== undefined) {
            input.value = value;
        }
        demandGrid.appendChild(input);
    }
}

function displayMessage(text, type = "") {
    messageBox.textContent = text;
    messageBox.className = `message ${type}`.trim();
}

function clearOutputs() {
    balanceInfo.textContent = "";
    stepLabel.textContent = "";
    tableContainer.innerHTML = "";
    summary.innerHTML = "";
}

function parseVector(grid, expectedLength, description) {
    const inputs = Array.from(grid.querySelectorAll("input"));
    if (inputs.length !== expectedLength) {
        throw new Error(`Не хватает полей для ${description}.`);
    }

    return inputs.map((input, index) => {
        const value = Number(String(input.value).replace(",", "."));
        if (!Number.isFinite(value)) {
            throw new Error(`Заполните ${description} (ячейка ${index + 1}).`);
        }
        if (value <= 0) {
            throw new Error(`${description} должны быть положительными.`);
        }
        return value;
    });
}

function parseMatrix(grid, rows, cols) {
    const inputs = Array.from(grid.querySelectorAll("input"));
    if (inputs.length !== rows * cols) {
        throw new Error("Не хватает значений в матрице стоимости.");
    }

    const matrix = [];
    for (let i = 0; i < rows; i += 1) {
        const row = [];
        for (let j = 0; j < cols; j += 1) {
            const idx = i * cols + j;
            const value = Number(String(inputs[idx].value).replace(",", "."));
            if (!Number.isFinite(value)) {
                throw new Error(`Заполните матрицу стоимости (ячейка ${i + 1}:${j + 1}).`);
            }
            if (value < 0) {
                throw new Error("Тарифы не могут быть отрицательными.");
            }
            row.push(value);
        }
        matrix.push(row);
    }
    return matrix;
}

function parseInputs() {
    const suppliers = clampDimension(supplierCountInput.value);
    const consumers = clampDimension(consumerCountInput.value);

    const supply = parseVector(supplyGrid, suppliers, "запасов");
    const demand = parseVector(demandGrid, consumers, "потребностей");
    const costs = parseMatrix(costGrid, suppliers, consumers);

    return { supply, demand, costs };
}

function createLabels(prefix, count) {
    return Array.from({ length: count }, (_, index) => `${prefix}${index + 1}`);
}

function balanceProblem(supply, demand, costs, supplyLabels, demandLabels) {
    const balancedSupply = [...supply];
    const balancedDemand = [...demand];
    const balancedCosts = costs.map((row) => [...row]);
    const rowLabels = [...supplyLabels];
    const colLabels = [...demandLabels];

    const totalSupply = balancedSupply.reduce((acc, value) => acc + value, 0);
    const totalDemand = balancedDemand.reduce((acc, value) => acc + value, 0);

    if (totalSupply === totalDemand) {
        return {
            supply: balancedSupply,
            demand: balancedDemand,
            costs: balancedCosts,
            supplyLabels: rowLabels,
            demandLabels: colLabels,
            info: "Баланс уже соблюдён.",
        };
    }

    if (totalSupply < totalDemand) {
        const fakeAmount = totalDemand - totalSupply;
        balancedSupply.push(fakeAmount);
        rowLabels.push(`S${rowLabels.length + 1}*`);
        balancedCosts.push(Array(balancedDemand.length).fill(0));
        return {
            supply: balancedSupply,
            demand: balancedDemand,
            costs: balancedCosts,
            supplyLabels: rowLabels,
            demandLabels: colLabels,
            info: `Добавлен фиктивный поставщик (${fakeAmount}) с нулевыми тарифами.`,
        };
    }

    const fakeAmount = totalSupply - totalDemand;
    balancedDemand.push(fakeAmount);
    colLabels.push(`D${colLabels.length + 1}*`);
    balancedCosts.forEach((row) => row.push(0));
    return {
        supply: balancedSupply,
        demand: balancedDemand,
        costs: balancedCosts,
        supplyLabels: rowLabels,
        demandLabels: colLabels,
        info: `Добавлен фиктивный потребитель (${fakeAmount}) с нулевыми тарифами.`,
    };
}

function northwestCorner(supply, demand) {
    const m = supply.length;
    const n = demand.length;
    const supplyLeft = supply.map((value) => value);
    const demandLeft = demand.map((value) => value);
    const allocations = Array.from({ length: m }, () => Array(n).fill(null));
    const steps = [];

    let i = 0;
    let j = 0;
    while (i < m && j < n) {
        const qty = Math.min(supplyLeft[i], demandLeft[j]);
        allocations[i][j] = (allocations[i][j] ?? 0) + qty;
        steps.push({ i, j, qty });
        supplyLeft[i] -= qty;
        demandLeft[j] -= qty;
        const moveRow = supplyLeft[i] === 0;
        const moveCol = demandLeft[j] === 0;
        if (moveRow) {
            i += 1;
        }
        if (moveCol) {
            j += 1;
        }
    }

    return { allocations, steps };
}

function renderTable(costs, allocations, supplyLabels, demandLabels, supply, demand, highlightCell) {
    const headerCells = demandLabels.map((label) => `<th>${label}</th>`).join("");
    let html = `<table class="result-table"><thead><tr><th></th>${headerCells}<th>Запасы</th></tr></thead><tbody>`;
    for (let i = 0; i < costs.length; i += 1) {
        html += `<tr><th>${supplyLabels[i]}</th>`;
        for (let j = 0; j < costs[0].length; j += 1) {
            const plan = allocations?.[i]?.[j];
            const highlight = highlightCell && highlightCell.i === i && highlightCell.j === j ? "highlight" : "";
            const planText = plan ?? "";
            html += `<td class="${highlight}"><div class="cell">${planText}<span class="cost">${costs[i][j]}</span></div></td>`;
        }
        html += `<td>${supply[i]}</td></tr>`;
    }
    const demandRow = demand.map((value) => `<td>${value}</td>`).join("");
    html += `<tr><th>Потр.</th>${demandRow}<td></td></tr></tbody></table>`;
    return html;
}

function totalCost(allocations, costs) {
    let sum = 0;
    for (let i = 0; i < allocations.length; i += 1) {
        for (let j = 0; j < allocations[0].length; j += 1) {
            const qty = allocations[i][j];
            if (qty !== null && qty !== undefined) {
                sum += qty * costs[i][j];
            }
        }
    }
    return sum;
}

function wait(ms) {
    return new Promise((resolve) => {
        setTimeout(resolve, ms);
    });
}

async function animateSolution({
    costs,
    supplyLabels,
    demandLabels,
    supply,
    demand,
    steps,
    delay,
}) {
    const allocations = Array.from({ length: supplyLabels.length }, () =>
        Array(demandLabels.length).fill(null),
    );

    for (let idx = 0; idx < steps.length; idx += 1) {
        const { i, j, qty } = steps[idx];
        allocations[i][j] = (allocations[i][j] ?? 0) + qty;
        stepLabel.textContent = `Шаг ${idx + 1} из ${steps.length}: ${supplyLabels[i]} → ${demandLabels[j]} ( +${qty} )`;
        tableContainer.innerHTML = renderTable(
            costs,
            allocations,
            supplyLabels,
            demandLabels,
            supply,
            demand,
            { i, j },
        );
        await wait(delay);
    }

    stepLabel.textContent = steps.length
        ? "Анимация завершена."
        : "План найден без шагов.";
    tableContainer.innerHTML = renderTable(
        costs,
        allocations,
        supplyLabels,
        demandLabels,
        supply,
        demand,
    );
    return allocations;
}

async function handleSolve(event) {
    event.preventDefault();
    if (isAnimating) {
        return;
    }
    clearOutputs();

    let data;
    try {
        data = parseInputs();
    } catch (error) {
        displayMessage(error.message, "error");
        return;
    }

    const supplyLabels = createLabels("S", data.supply.length);
    const demandLabels = createLabels("D", data.demand.length);
    const balanced = balanceProblem(
        data.supply,
        data.demand,
        data.costs,
        supplyLabels,
        demandLabels,
    );
    balanceInfo.textContent = balanced.info;

    const stepsData = northwestCorner([...balanced.supply], [...balanced.demand]);
    const delayValue = Math.max(
        100,
        Math.round(Number(delayInput.value) * 1000) || 800,
    );

    displayMessage("Выполняю метод северо-западного угла...", "success");
    solveButton.disabled = true;
    isAnimating = true;
    try {
        const finalAllocations = await animateSolution({
            costs: balanced.costs,
            supplyLabels: balanced.supplyLabels,
            demandLabels: balanced.demandLabels,
            supply: balanced.supply,
            demand: balanced.demand,
            steps: stepsData.steps,
            delay: delayValue,
        });
        const total = totalCost(finalAllocations, balanced.costs);
        summary.innerHTML = `<p>Опорный план:</p>${renderTable(
            balanced.costs,
            finalAllocations,
            balanced.supplyLabels,
            balanced.demandLabels,
            balanced.supply,
            balanced.demand,
        )}<p>Полная стоимость: <strong>${total}</strong></p>`;
        displayMessage("Опорное решение построено.", "success");
    } catch (error) {
        displayMessage(`Ошибка при расчёте: ${error.message}`, "error");
    } finally {
        isAnimating = false;
        solveButton.disabled = false;
    }
}

function applyDemoData() {
    supplierCountInput.value = demoData.supply.length;
    consumerCountInput.value = demoData.demand.length;
    buildDynamicFields(demoData);
    displayMessage("Демонстрационный пример загружен.", "success");
    clearOutputs();
}

function handleDimensionChange() {
    supplierCountInput.value = clampDimension(supplierCountInput.value);
    consumerCountInput.value = clampDimension(consumerCountInput.value);
    buildDynamicFields();
    clearOutputs();
    displayMessage("Размерность обновлена. Заполните данные заново.", "");
}

form.addEventListener("submit", handleSolve);
demoButton.addEventListener("click", applyDemoData);
supplierCountInput.addEventListener("change", handleDimensionChange);
consumerCountInput.addEventListener("change", handleDimensionChange);

window.addEventListener("DOMContentLoaded", () => {
    buildDynamicFields();
    displayMessage("Заполните поля и нажмите «Решить задачу».", "");
});
