<template>
  <div class="chart"><canvas ref="el" :aria-label="label" role="img"></canvas></div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import {
  Chart, BarController, LineController, DoughnutController, BarElement, LineElement, PointElement, ArcElement,
  CategoryScale, LinearScale, Tooltip, Legend, Filler,
} from 'chart.js';

Chart.register(BarController, LineController, DoughnutController, BarElement, LineElement, PointElement, ArcElement, CategoryScale, LinearScale, Tooltip, Legend, Filler);
Chart.defaults.font.family = getComputedStyle(document.documentElement).fontFamily;
Chart.defaults.color = '#7d6e63';

const props = defineProps({ config: { type: Object, required: true }, label: { type: String, default: '' } });
const el = ref(null);
let chart;

function render() {
  chart?.destroy();
  chart = new Chart(el.value, { ...props.config, options: { responsive: true, maintainAspectRatio: false, ...props.config.options } });
}
onMounted(render);
watch(() => props.config, render, { deep: true });
onBeforeUnmount(() => chart?.destroy());
</script>

<style scoped>
.chart { position: relative; height: 260px; }
</style>
