-- Topu Keserim puan sıralaması. Supabase > SQL Editor'e yapıştırılıp çalıştırılır.
-- Tablolar dışarıya kapalıdır; oyun yalnız alttaki üç işlevi çağırabilir. Tekrar çalıştırmak puanları silmez.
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

-- Nick kuralları: küfür ve aile kelimeleri olmaz, aynı nick iki kişide olmaz
create or replace function ozel.kucuk(p text) returns text language sql immutable set search_path = '' as $$
  select lower(translate(p, 'IİÇĞÖŞÜÂÎÛÊ', 'ıiçğöşüâîûê'))
$$;
create or replace function ozel.sade(p text) returns text language sql immutable set search_path = '' as $$
  select translate(ozel.kucuk(p), 'çğıöşüâîûê', 'cgiosuaiue')
$$;
-- Karşılaştırma anahtarı: "Şenol Abi", "senol.abi" ve "SENOLABI" aynı nick sayılır
create or replace function ozel.anahtar(p text) returns text language sql immutable set search_path = '' as $$
  select regexp_replace(ozel.sade(p), '[^a-z0-9]', '', 'g')
$$;
create or replace function ozel.yasak_mi(p text) returns boolean language plpgsql immutable set search_path = '' as $$
declare
  -- Nerede geçerse geçsin yasak
  kok constant text := 'baba|annen|bacin|ananin|ananis|ananisi|avrat|avrad|orosp|orosb|orusp|siktir|sikey|sikeri|sikici|sikis|amcik|aminak|aminag|aminako|yarrak|pezeven|kahpe|kaltak|ibne|gavat|pust|fahise|serefsiz|gerizekal|tasak|dassak|gotver|gotune|gotun|porno|penis|vajina|fuck|bitch|nigger|nigga';
  -- Kelimenin başındaysa yasak
  bas constant text := 'anne|baci|yarak|amk|salak|aptal';
  -- Yalnız tek başına yasak
  tam constant text := 'ana|anan|anam|anani|ananiz|anana|am|amq|aq|mk|oc|pic|got|gotu|bok|sg|kari|karin';
  -- Türkçe harfleri ayrı tutulan kökler: ışık, aşık, Beşiktaş takılmaz
  asil constant text := 'sik|piç|amına|amını|amın |göt|oç |döl ';
  v text; w text; f text; d text;
begin
  foreach v in array array[translate(ozel.kucuk(p), '013457', 'oieast'), regexp_replace(ozel.kucuk(p), '[0-9]', '', 'g')] loop
    foreach w in array array[v, regexp_replace(v, '(.)\1+', '\1', 'g')] loop
      d := ' ' || btrim(regexp_replace(w, '[^a-zçğıöşü]+', ' ', 'g')) || ' ' || regexp_replace(w, '[^a-zçğıöşü]', '', 'g') || ' ';
      if d ~ (' (' || asil || ')') then return true; end if;
    end loop;
    f := ozel.sade(v);
    foreach w in array array[f, regexp_replace(f, '(.)\1+', '\1', 'g'), regexp_replace(f, '(.)\1\1+', '\1\1', 'g')] loop
      d := regexp_replace(w, '[^a-z]', '', 'g');
      if d ~ kok then return true; end if;
      d := ' ' || btrim(regexp_replace(w, '[^a-z]+', ' ', 'g')) || ' ' || d || ' ';
      if d ~ (' (' || bas || ')') or d ~ (' (' || tam || ') ') then return true; end if;
    end loop;
  end loop;
  return false;
end $$;

-- Eski kayıtlar: deneme satırları silinir, kurala uymayan ya da çakışan nick "Oyuncu N" olur
alter table ozel.oyuncu add column if not exists anahtar text;
delete from ozel.oyuncu where kimlik in ('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000b');
do $$
declare r record; n int := 0; v text;
begin
  for r in select o.kimlik, o.ad, o.anahtar from ozel.oyuncu o order by (select min(s.zaman) from ozel.skor s where s.kimlik = o.kimlik) loop
    v := r.ad;
    if ozel.yasak_mi(v) or char_length(ozel.anahtar(v)) < 2
      or exists (select 1 from ozel.oyuncu x where x.kimlik <> r.kimlik and x.anahtar = ozel.anahtar(v)) then
      loop
        n := n + 1; v := 'Oyuncu ' || n;
        exit when not exists (select 1 from ozel.oyuncu x where x.anahtar = ozel.anahtar(v));
      end loop;
    end if;
    update ozel.oyuncu set ad = v, anahtar = ozel.anahtar(v) where kimlik = r.kimlik;
  end loop;
end $$;
alter table ozel.oyuncu alter column anahtar set not null;
create unique index if not exists oyuncu_anahtar on ozel.oyuncu (anahtar);

-- Nick alır. Yanıt: tamam, dolu, yasak ya da kisa
create or replace function public.ad_al(p_kimlik uuid, p_ad text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_ad text := btrim(left(btrim(regexp_replace(coalesce(p_ad, ''), '[^a-zA-Z0-9çğıöşüÇĞİÖŞÜâîûêÂÎÛÊ ._-]', '', 'g')), 14));
begin
  if p_kimlik is null or char_length(v_ad) < 2 or char_length(ozel.anahtar(v_ad)) < 2 then return 'kisa'; end if;
  if ozel.yasak_mi(v_ad) then return 'yasak'; end if;
  insert into ozel.oyuncu (kimlik, ad, anahtar) values (p_kimlik, v_ad, ozel.anahtar(v_ad))
    on conflict (kimlik) do update set ad = excluded.ad, anahtar = excluded.anahtar;
  return 'tamam';
exception when unique_violation then return 'dolu';
end $$;

-- Puan yazar: oyuncunun yalnız en iyi puanı kalır, olmayacak puan reddedilir
create or replace function public.puan_yaz(p_kimlik uuid, p_ad text, p_tur text, p_gun int, p_puan int)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_gun int := case when p_tur = 'gun' then p_gun else 0 end;
  v_bugun date := (now() at time zone 'Europe/Istanbul')::date;
  v_sonuc text;
begin
  if p_puan is null or p_puan <= 0 or p_puan > (case p_tur when 'gun' then 100000 when 'sure' then 200000 when 'tek' then 1000000 else 0 end) then
    raise exception 'puan gecersiz';
  end if;
  if p_tur = 'gun' and (p_gun is null or p_gun not in (
    to_char(v_bugun - 1, 'YYYYMMDD')::int, to_char(v_bugun, 'YYYYMMDD')::int, to_char(v_bugun + 1, 'YYYYMMDD')::int)) then
    raise exception 'gun gecersiz';
  end if;
  if not exists (select 1 from ozel.oyuncu o where o.kimlik = p_kimlik and o.ad = p_ad) then
    v_sonuc := public.ad_al(p_kimlik, p_ad);
    if v_sonuc <> 'tamam' then raise exception 'ad %', v_sonuc; end if;
  end if;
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

revoke all on function public.puan_yaz(uuid, text, text, int, int), public.siralama(uuid, text, int), public.ad_al(uuid, text) from public, authenticated;
grant execute on function public.puan_yaz(uuid, text, text, int, int), public.siralama(uuid, text, int), public.ad_al(uuid, text) to anon;
notify pgrst, 'reload schema';
