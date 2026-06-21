
CREATE TABLE public.daily_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  log_date DATE NOT NULL UNIQUE,
  notes TEXT NOT NULL DEFAULT '',
  mood INT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.tasks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  log_date DATE NOT NULL,
  title TEXT NOT NULL,
  done BOOLEAN NOT NULL DEFAULT false,
  position INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX tasks_log_date_idx ON public.tasks(log_date);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_logs TO anon, authenticated;
GRANT ALL ON public.daily_logs TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tasks TO anon, authenticated;
GRANT ALL ON public.tasks TO service_role;

ALTER TABLE public.daily_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public read daily_logs" ON public.daily_logs FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "public insert daily_logs" ON public.daily_logs FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "public update daily_logs" ON public.daily_logs FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "public delete daily_logs" ON public.daily_logs FOR DELETE TO anon, authenticated USING (true);

CREATE POLICY "public read tasks" ON public.tasks FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "public insert tasks" ON public.tasks FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "public update tasks" ON public.tasks FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "public delete tasks" ON public.tasks FOR DELETE TO anon, authenticated USING (true);

CREATE OR REPLACE FUNCTION public.update_updated_at_column() RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_daily_logs_updated_at BEFORE UPDATE ON public.daily_logs
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
