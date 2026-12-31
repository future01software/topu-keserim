-- Topu Keserim puan sıralaması. Supabase > SQL Editor'e yapıştırılıp bir kez çalıştırılır.
-- Tablolar dışarıya kapalıdır; oyun yalnız alttaki iki işlevi çağırabilir. Tekrar çalıştırmak puanları silmez.
create schema if not exists ozel;

create table if not exists ozel.oyuncu (
  kimlik uuid primary key,
  ad text not null check (char_length(ad) between 2 and 14)
);
create table if not exists ozel.skor (
  kimlik uuid not null references ozel.oyuncu on delete cascade,
  tur text not null check (tur in ('gun', 'sure', 'tek')),
  gun int not null,
  puan int not null check (puan > 0),
  zaman timestamptz not null default now(),
  primary key (kimlik, tur, gun)
);
create index if not exists skor_sira on ozel.skor (tur, gun, puan desc, zaman);
alter table ozel.oyuncu enable row level security;
alter table ozel.skor enable row level security;
revoke all on schema ozel from public, anon, authenticated;

-- Puan yazar: oyuncunun yalnız en iyi puanı kalır, olmayacak puan reddedilir
create or replace function public.puan_yaz(p_kimlik uuid, p_ad text, p_tur text, p_gun int, p_puan int)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_ad text := left(btrim(regexp_replace(coalesce(p_ad, ''), '[^[:alnum:]çğıöşüÇĞİÖŞÜ ._-]', '', 'g')), 14);
  v_gun int := case when p_tur = 'gun' then p_gun else 0 end;
  v_bugun date := (now() at time zone 'Europe/Istanbul')::date;
begin
  if p_kimlik is null or char_length(v_ad) < 2 then raise exception 'ad gecersiz'; end if;
  if p_puan is null or p_puan <= 0 or p_puan > (case p_tur when 'gun' then 100000 when 'sure' then 200000 when 'tek' then 1000000 else 0 end) then
    raise exception 'puan gecersiz';
  end if;
  if p_tur = 'gun' and (p_gun is null or p_gun not in (
    to_char(v_bugun - 1, 'YYYYMMDD')::int, to_char(v_bugun, 'YYYYMMDD')::int, to_char(v_bugun + 1, 'YYYYMMDD')::int)) then
    raise exception 'gun gecersiz';
  end if;
  insert into ozel.oyuncu as o (kimlik, ad) values (p_kimlik, v_ad)
    on conflict (kimlik) do update set ad = excluded.ad where o.ad <> excluded.ad;
  insert into ozel.skor as s (kimlik, tur, gun, puan) values (p_kimlik, p_tur, v_gun, p_puan)
    on conflict (kimlik, tur, gun) do update set puan = excluded.puan, zaman = now() where excluded.puan > s.puan;
end $$;

-- İlk 50 ile soran oyuncunun kendi sırası. Kimlikler dışarı verilmez
create or replace function public.siralama(p_kimlik uuid, p_tur text, p_gun int)
returns table (sira bigint, ad text, puan int, ben boolean) language sql stable security definer set search_path = '' as $$
  select t.sira, t.ad, t.puan, t.ben from (
    select row_number() over (order by s.puan desc, s.zaman) as sira, o.ad, s.puan, coalesce(s.kimlik = p_kimlik, false) as ben
    from ozel.skor s join ozel.oyuncu o on o.kimlik = s.kimlik
    where s.tur = p_tur and s.gun = case when p_tur = 'gun' then p_gun else 0 end
  ) t where t.sira <= 50 or t.ben order by t.sira
$$;

revoke all on function public.puan_yaz(uuid, text, text, int, int), public.siralama(uuid, text, int) from public, authenticated;
grant execute on function public.puan_yaz(uuid, text, text, int, int), public.siralama(uuid, text, int) to anon;
notify pgrst, 'reload schema';
