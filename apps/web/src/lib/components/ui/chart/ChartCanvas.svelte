<script lang="ts">
  import { Chart, type ChartConfiguration } from 'chart.js';
  import { ensureChartJsRegistered } from './chartSetup';

  interface Props {
    config: ChartConfiguration;
    ariaLabel: string;
    class?: string;
    onChartReady?: (chart: Chart | null) => void;
  }

  let { config, ariaLabel, class: className = '', onChartReady }: Props = $props();

  let canvasEl = $state<HTMLCanvasElement | null>(null);
  let chartInstance: Chart | null = null;
  let currentType: string | null = null;

  $effect(() => {
    const el = canvasEl;
    const nextConfig = config;
    if (!el) return;

    ensureChartJsRegistered();

    if (!chartInstance || currentType !== nextConfig.type) {
      if (chartInstance) {
        chartInstance.destroy();
        chartInstance = null;
      }
      chartInstance = new Chart(el, nextConfig);
      currentType = nextConfig.type;
      onChartReady?.(chartInstance);
      return;
    }

    chartInstance.data = nextConfig.data;
    if (nextConfig.options) {
      chartInstance.options = nextConfig.options;
    }
    chartInstance.update('none');
  });

  $effect(() => {
    return () => {
      if (chartInstance) {
        chartInstance.destroy();
        chartInstance = null;
        currentType = null;
        onChartReady?.(null);
      }
    };
  });
</script>

<div class="ui-chart relative h-full w-full min-h-0 {className}">
  <canvas bind:this={canvasEl} aria-label={ariaLabel}></canvas>
</div>
