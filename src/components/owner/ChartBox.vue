<template>
  <div class="chart"><canvas ref="el" :aria-label="label" role="img"></canvas></div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import { Chart, BarController, BarElement, CategoryScale, LinearScale, Tooltip } from 'chart.js';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);

const props = defineProps({ config: { type: Object, required: true }, label: { type: String, default: '' } });
const el = ref(null);
let chart;

// Канва CSS өзгөрмөлөрүн түз окубайт, ошондуктан түстөрдү барактын темасынан алабыз
function theme(css) {
  const v = (name) => css.getPropertyValue(name).trim();
  const font = { family: css.fontFamily, size: 12 };
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    interaction: { mode: 'index', intersect: false },
    datasets: { bar: { hoverBackgroundColor: (c) => c.dataset.backgroundColor[c.dataIndex], maxBarThickness: 40, borderRadius: 4, categoryPercentage: 0.9, barPercentage: 0.85 } },
    scales: {
      x: { grid: { display: false }, border: { color: v('--line') }, ticks: { color: v('--muted'), font, maxRotation: 0, autoSkipPadding: 14 } },
      y: { beginAtZero: true, grid: { color: v('--line') }, border: { display: false }, ticks: { color: v('--muted'), font, maxTicksLimit: 5, callback: (n) => n.toLocaleString('ru-RU') } },
    },
    plugins: {
      tooltip: {
        backgroundColor: v('--raised'), borderColor: v('--line'), borderWidth: 1, cornerRadius: 8, padding: 10, displayColors: false,
        titleColor: v('--muted'), titleFont: { ...font, weight: 400 }, bodyColor: v('--ink'), bodyFont: { ...font, size: 14, weight: 600 },
        footerColor: v('--muted'), footerFont: { ...font, weight: 400 },
        callbacks: props.config.options?.plugins?.tooltip?.callbacks,
      },
    },
  };
}

function render() {
  chart?.destroy();
  chart = new Chart(el.value, { type: props.config.type, data: props.config.data, options: theme(getComputedStyle(el.value)) });
}
onMounted(async () => {
  render();
  await document.fonts.ready;
  if (chart) chart.update();
});
watch(() => props.config, render);
onBeforeUnmount(() => {
  chart?.destroy();
  chart = null;
});
</script>

<style scoped>
.chart { position: relative; height: 270px; }
</style>
