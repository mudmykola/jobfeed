<script lang="ts">
  import type { Snippet } from 'svelte';
  import Header from '$lib/components/header/Header.svelte';
  import '$lib/styles/app.css';
  import type { LayoutData } from './$types';

  interface Props {
    data: LayoutData;
    children: Snippet;
  }

  let { data, children }: Props = $props();
</script>

<div class="app-shell min-h-screen bg-canvas text-primary">
  <Header profile={data.profile} workspace={data.workspace} />
  <main class="app-shell__main mx-auto max-w-9xl px-4 py-5 sm:px-6 2xl:px-8">
    {@render children()}
  </main>
</div>
