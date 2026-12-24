<script lang="ts">
  interface Props {
    class?: string;
  }

  let { class: className = 'h-4 w-full' }: Props = $props();
</script>

<div class="ui-skeleton animate-pulse rounded-md bg-muted {className}" aria-hidden="true"></div>
