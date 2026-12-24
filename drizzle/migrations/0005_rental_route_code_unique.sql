DROP INDEX IF EXISTS public.cars_handheld_code_unique;
CREATE UNIQUE INDEX cars_route_code_unique ON public.cars (route_code) WHERE route_code IS NOT NULL;