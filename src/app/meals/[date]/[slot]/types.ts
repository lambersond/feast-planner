export type MealRouteProps = {
  params: Promise<{ date: string; slot: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}
