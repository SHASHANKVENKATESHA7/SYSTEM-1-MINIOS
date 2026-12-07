
let processes = [];

function addProcess() {
    const pid = document.getElementById("pid").value.trim();
    const arrival = Number(document.getElementById("arrival").value);
    const burst = Number(document.getElementById("burst").value);
    const priority = Number(document.getElementById("priority").value);

    if (!pid || processes.some(p => p.pid === pid)) {
        alert("Enter a unique Process ID.");
        return;
    }

    if (!Number.isInteger(arrival) || arrival < 0 ||
        !Number.isInteger(burst) || burst <= 0 ||
        !Number.isInteger(priority) || priority < 0) {
        alert("Enter valid non-negative arrival and priority values and a positive burst time.");
        return;
    }

    processes.push({ pid, arrival, burst, priority });
    renderProcesses();

    document.getElementById("pid").value =
        "P" + (processes.length + 1);
}

function renderProcesses() {
    const table = document.getElementById("processTable");
    table.innerHTML = "";

    processes.forEach((p, index) => {
        const row = table.insertRow();
        [p.pid, p.arrival, p.burst, p.priority].forEach(value => {
            row.insertCell().textContent = value;
        });

        const action = row.insertCell();
        const button = document.createElement("button");
        button.textContent = "Remove";
        button.onclick = () => {
            processes.splice(index, 1);
            renderProcesses();
        };
        action.appendChild(button);
    });
}

function loadSample() {
    processes = [
        { pid: "P1", arrival: 0, burst: 5, priority: 2 },
        { pid: "P2", arrival: 1, burst: 3, priority: 1 },
        { pid: "P3", arrival: 2, burst: 8, priority: 3 },
        { pid: "P4", arrival: 3, burst: 2, priority: 2 }
    ];
    renderProcesses();
}

function clearProcesses() {
    processes = [];
    renderProcesses();
    document.getElementById("gantt").textContent =
        "Add processes and run the simulation.";
    document.getElementById("resultTable").innerHTML = "";
    document.getElementById("avgWaiting").textContent = "0";
    document.getElementById("avgTurnaround").textContent = "0";
}

function runSimulation() {
    if (!processes.length) {
        alert("Please add processes first.");
        return;
    }

    const algorithm = document.getElementById("algorithm").value;
    const quantum = Number(document.getElementById("quantum").value);

    if (algorithm === "RR" &&
        (!Number.isInteger(quantum) || quantum <= 0)) {
        alert("Time Quantum must be a positive integer.");
        return;
    }

    let jobs = processes.map((p, index) => ({
        ...p,
        index,
        remaining: p.burst
    }));

    let timeline = [];
    let time = 0;
    let completed = [];

    function execute(job, duration) {
        const start = time;
        time += duration;
        job.remaining -= duration;

        timeline.push({
            pid: job.pid,
            start,
            end: time
        });

        if (job.remaining === 0) {
            completed.push({
                pid: job.pid,
                completion: time,
                turnaround: time - job.arrival,
                waiting: time - job.arrival - job.burst,
                index: job.index
            });
        }
    }

    if (algorithm === "FCFS" ||
        algorithm === "SJF" ||
        algorithm === "PRIORITY") {

        let pending = [...jobs];

        while (pending.length) {
            const available = pending.filter(p => p.arrival <= time);

            if (!available.length) {
                const next = Math.min(...pending.map(p => p.arrival));
                time = next;
                continue;
            }

            let selected;

            if (algorithm === "FCFS") {
                selected = available.sort(
                    (a, b) => a.arrival - b.arrival || a.index - b.index
                )[0];
            } else if (algorithm === "SJF") {
                selected = available.sort(
                    (a, b) => a.burst - b.burst ||
                    a.arrival - b.arrival || a.index - b.index
                )[0];
            } else {
                selected = available.sort(
                    (a, b) => a.priority - b.priority ||
                    a.arrival - b.arrival || a.index - b.index
                )[0];
            }

            execute(selected, selected.remaining);
            pending = pending.filter(p => p !== selected);
        }

    } else {
        let queue = [];
        let pending = [...jobs].sort(
            (a, b) => a.arrival - b.arrival || a.index - b.index
        );

        while (pending.length || queue.length) {
            while (pending.length && pending[0].arrival <= time) {
                queue.push(pending.shift());
            }

            if (!queue.length) {
                time = pending[0].arrival;
                continue;
            }

            const current = queue.shift();
            const duration = Math.min(quantum, current.remaining);

            execute(current, duration);

            while (pending.length && pending[0].arrival <= time) {
                queue.push(pending.shift());
            }

            if (current.remaining > 0) {
                queue.push(current);
            }
        }
    }

    completed.sort((a, b) => a.index - b.index);

    displayGantt(timeline);
    displayResults(completed);
}

function displayGantt(timeline) {
    const container = document.getElementById("gantt");
    container.innerHTML = "";

    timeline.forEach(item => {
        const block = document.createElement("div");
        block.className = "block";
        block.style.flex = item.end - item.start;
        block.innerHTML =
            `<strong>${item.pid}</strong><br>${item.start} - ${item.end}`;
        container.appendChild(block);
    });
}

function displayResults(results) {
    const table = document.getElementById("resultTable");
    table.innerHTML = "";

    let totalWaiting = 0;
    let totalTurnaround = 0;

    results.forEach(p => {
        const row = table.insertRow();

        [p.pid, p.completion, p.turnaround, p.waiting]
            .forEach(value => {
                row.insertCell().textContent = value;
            });

        totalWaiting += p.waiting;
        totalTurnaround += p.turnaround;
    });

    document.getElementById("avgWaiting").textContent =
        (totalWaiting / results.length).toFixed(2);

    document.getElementById("avgTurnaround").textContent =
        (totalTurnaround / results.length).toFixed(2);
}

renderProcesses();
