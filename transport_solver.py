from __future__ import annotations

import os
import time
from typing import List, Optional, Tuple


def clear_screen() -> None:
    """Clear the terminal to make the animation noticeable."""
    os.system("cls" if os.name == "nt" else "clear")


def read_int(prompt: str, min_value: int = 1) -> int:
    while True:
        raw = input(prompt).strip()
        try:
            value = int(raw)
            if value < min_value:
                raise ValueError
            return value
        except ValueError:
            print(f"Введите целое число не меньше {min_value}.")


def read_sequence(prompt: str, expected_count: int, allow_zero: bool = False) -> List[int]:
    while True:
        raw = input(prompt).strip().split()
        if len(raw) != expected_count:
            print(f"Нужно указать ровно {expected_count} чисел.")
            continue
        try:
            numbers = [int(x) for x in raw]
        except ValueError:
            print("Используйте целые числа.")
            continue
        if not allow_zero and any(value <= 0 for value in numbers):
            print("Числа должны быть положительными.")
            continue
        if allow_zero and any(value < 0 for value in numbers):
            print("Числа должны быть неотрицательными.")
            continue
        return numbers


def read_problem_data() -> Tuple[List[int], List[int], List[List[int]], List[str], List[str]]:
    use_demo = input(
        "Использовать демонстрационный пример (да/нет)? "
        "[да] "
    ).strip().lower()
    if use_demo in ("", "y", "yes", "д", "да"):
        supply = [15, 25, 10]
        demand = [5, 15, 15, 15]
        costs = [
            [2, 3, 1, 4],
            [3, 2, 5, 9],
            [4, 6, 2, 5],
        ]
        supply_labels = [f"S{i+1}" for i in range(len(supply))]
        demand_labels = [f"D{j+1}" for j in range(len(demand))]
        return supply, demand, costs, supply_labels, demand_labels

    suppliers = read_int("Число поставщиков: ")
    consumers = read_int("Число потребителей: ")
    supply = read_sequence(
        f"Введите {suppliers} значений запасов через пробел: ", suppliers
    )
    demand = read_sequence(
        f"Введите {consumers} значений потребностей через пробел: ", consumers
    )
    costs: List[List[int]] = []
    for i in range(suppliers):
        row = read_sequence(
            f"Введите {consumers} стоимостей для поставщика S{i+1}: ",
            consumers,
            allow_zero=True,
        )
        costs.append(row)
    supply_labels = [f"S{i+1}" for i in range(suppliers)]
    demand_labels = [f"D{j+1}" for j in range(consumers)]
    return supply, demand, costs, supply_labels, demand_labels


def balance_problem(
    supply: List[int],
    demand: List[int],
    costs: List[List[int]],
    supply_labels: List[str],
    demand_labels: List[str],
) -> Tuple[List[int], List[int], List[List[int]], str]:
    total_supply = sum(supply)
    total_demand = sum(demand)
    if total_supply == total_demand:
        return supply, demand, costs, "Баланс уже выдержан."

    info: str
    if total_supply < total_demand:
        fake_amount = total_demand - total_supply
        supply.append(fake_amount)
        costs.append([0] * len(demand))
        supply_labels.append(f"S{len(supply_labels) + 1}*")
        info = (
            "Добавлен фиктивный поставщик с нулевыми тарифами "
            f"({fake_amount} ед.), чтобы восстановить баланс."
        )
    else:
        fake_amount = total_supply - total_demand
        for row in costs:
            row.append(0)
        demand.append(fake_amount)
        demand_labels.append(f"D{len(demand_labels) + 1}*")
        info = (
            "Добавлен фиктивный потребитель с нулевыми тарифами "
            f"({fake_amount} ед.), чтобы восстановить баланс."
        )
    return supply, demand, costs, info


def northwest_corner(
    supply: List[int], demand: List[int]
) -> Tuple[List[List[Optional[int]]], List[Tuple[int, int, int]]]:
    m, n = len(supply), len(demand)
    supply_left = supply[:]
    demand_left = demand[:]
    allocations: List[List[Optional[int]]] = [[None for _ in range(n)] for _ in range(m)]
    steps: List[Tuple[int, int, int]] = []
    i = j = 0
    while i < m and j < n:
        qty = min(supply_left[i], demand_left[j])
        allocations[i][j] = qty if allocations[i][j] is None else allocations[i][j] + qty
        steps.append((i, j, qty))
        supply_left[i] -= qty
        demand_left[j] -= qty
        move_row = supply_left[i] == 0
        move_col = demand_left[j] == 0
        if move_row:
            i += 1
        if move_col:
            j += 1
    return allocations, steps


def render_table(
    costs: List[List[int]],
    allocations: List[List[Optional[int]]],
    supply_labels: List[str],
    demand_labels: List[str],
    supply: List[int],
    demand: List[int],
    highlight: Optional[Tuple[int, int]] = None,
) -> str:
    m, n = len(costs), len(costs[0])
    header = [""] + demand_labels + ["Запасы"]
    rows = [header]
    for i in range(m):
        row = [supply_labels[i]]
        for j in range(n):
            alloc = allocations[i][j]
            cell = "."
            if alloc is not None:
                cell = str(alloc)
            cell = f"{cell}|{costs[i][j]}"
            if highlight == (i, j):
                cell = f">{cell}<"
            row.append(cell)
        row.append(str(supply[i]))
        rows.append(row)
    demand_row = ["Потр."] + [str(x) for x in demand] + [""]
    rows.append(demand_row)

    widths = [0] * len(rows[0])
    for row in rows:
        for idx, cell in enumerate(row):
            widths[idx] = max(widths[idx], len(cell))

    def format_row(row: List[str]) -> str:
        return "| " + " | ".join(cell.center(widths[idx]) for idx, cell in enumerate(row)) + " |"

    border = "+-" + "-+-".join("-" * width for width in widths) + "-+"
    lines = [border, format_row(header), border]
    for row in rows[1:-1]:
        lines.append(format_row(row))
    lines.append(border)
    lines.append(format_row(demand_row))
    lines.append(border)
    return "\n".join(lines)


def animate_solution(
    costs: List[List[int]],
    supply_labels: List[str],
    demand_labels: List[str],
    supply: List[int],
    demand: List[int],
    steps: List[Tuple[int, int, int]],
    delay: float,
) -> List[List[Optional[int]]]:
    allocations: List[List[Optional[int]]] = [
        [None for _ in range(len(demand_labels))] for _ in range(len(supply_labels))
    ]
    for idx, (i, j, qty) in enumerate(steps, 1):
        cell_value = allocations[i][j] or 0
        allocations[i][j] = cell_value + qty
        clear_screen()
        print(
            f"Шаг {idx} из {len(steps)}: распределяем {qty} ед. в ячейку {supply_labels[i]} -> {demand_labels[j]}"
        )
        print(render_table(costs, allocations, supply_labels, demand_labels, supply, demand, (i, j)))
        time.sleep(delay)
    return allocations


def total_cost(allocations: List[List[Optional[int]]], costs: List[List[int]]) -> int:
    result = 0
    for i, row in enumerate(allocations):
        for j, qty in enumerate(row):
            if qty is not None:
                result += qty * costs[i][j]
    return result


def ask_animation_delay() -> float:
    raw = input("Задержка между кадрами анимации (сек., по умолчанию 0.8): ").strip()
    if not raw:
        return 0.8
    try:
        value = float(raw.replace(",", "."))
        return max(0.1, value)
    except ValueError:
        print("Неверное значение, использую 0.8 сек.")
        return 0.8


def main() -> None:
    supply, demand, costs, supply_labels, demand_labels = read_problem_data()
    supply, demand, costs, balance_info = balance_problem(
        supply, demand, costs, supply_labels, demand_labels
    )
    print(balance_info)
    delay = ask_animation_delay()
    input("Нажмите Enter, чтобы начать анимацию метода северо-западного угла...")
    _, steps = northwest_corner(supply[:], demand[:])
    final_allocations = animate_solution(
        costs, supply_labels, demand_labels, supply, demand, steps, delay
    )
    print("\nИтоговое опорное решение:")
    print(render_table(costs, final_allocations, supply_labels, demand_labels, supply, demand))
    print(f"Полная стоимость перевозок: {total_cost(final_allocations, costs)}")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nРабота программы прервана пользователем.")
