-- ========== ENUMS ==========
CREATE TYPE public.app_role AS ENUM ('super_admin', 'admin', 'customer');
CREATE TYPE public.order_status AS ENUM ('pending', 'processing', 'shipped', 'delivered', 'cancelled');
CREATE TYPE public.payment_method AS ENUM ('cod', 'paystack', 'flutterwave');
CREATE TYPE public.payment_status AS ENUM ('unpaid', 'paid', 'failed', 'refunded');
CREATE TYPE public.product_status AS ENUM ('active', 'draft', 'archived');

-- ========== UPDATED_AT HELPER ==========
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

-- ========== PROFILES ==========
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text,
  avatar_url text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ========== ROLES ==========
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
CREATE INDEX user_roles_user_idx ON public.user_roles(user_id);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.user_id = _user_id AND ur.role IN ('admin','super_admin') AND p.is_active
  )
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.user_id = _user_id AND ur.role = 'super_admin' AND p.is_active
  )
$$;

CREATE POLICY "Users read own roles" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_super_admin(auth.uid()));

CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_staff(auth.uid()));
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.is_super_admin(auth.uid()))
  WITH CHECK (id = auth.uid() OR public.is_super_admin(auth.uid()));

-- Block non-super-admins from changing protected profile columns
CREATE OR REPLACE FUNCTION public.protect_profile_columns()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_super_admin(auth.uid()) THEN
    NEW.is_active := OLD.is_active;
    NEW.email := OLD.email;
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER profiles_protect BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.protect_profile_columns();

-- ========== SETTINGS ==========
CREATE TABLE public.site_settings (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  store_name text NOT NULL DEFAULT 'ABstores',
  tagline text NOT NULL DEFAULT 'Everyday goods, thoughtfully chosen.',
  support_email text NOT NULL DEFAULT 'hello@abstores.ng',
  support_phone text NOT NULL DEFAULT '+234 800 000 0000',
  address text NOT NULL DEFAULT 'Lagos, Nigeria',
  cod_enabled boolean NOT NULL DEFAULT true,
  shipping_fee numeric(12,2) NOT NULL DEFAULT 2500 CHECK (shipping_fee >= 0),
  free_shipping_threshold numeric(12,2) NOT NULL DEFAULT 50000 CHECK (free_shipping_threshold >= 0),
  low_stock_threshold int NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.site_settings TO anon, authenticated;
GRANT UPDATE ON public.site_settings TO authenticated;
GRANT ALL ON public.site_settings TO service_role;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads settings" ON public.site_settings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Super admin updates settings" ON public.site_settings FOR UPDATE TO authenticated
  USING (public.is_super_admin(auth.uid())) WITH CHECK (public.is_super_admin(auth.uid()));
CREATE TRIGGER settings_updated BEFORE UPDATE ON public.site_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
INSERT INTO public.site_settings (id) VALUES (1);

-- ========== CATEGORIES ==========
CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text NOT NULL DEFAULT '',
  image_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.categories TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.categories TO authenticated;
GRANT ALL ON public.categories TO service_role;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads categories" ON public.categories FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Staff insert categories" ON public.categories FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Staff update categories" ON public.categories FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Staff delete categories" ON public.categories FOR DELETE TO authenticated USING (public.is_staff(auth.uid()));
CREATE TRIGGER categories_updated BEFORE UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ========== PRODUCTS ==========
CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 160),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text NOT NULL DEFAULT '',
  price numeric(12,2) NOT NULL CHECK (price >= 0),
  compare_at_price numeric(12,2) CHECK (compare_at_price IS NULL OR compare_at_price >= 0),
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  stock int NOT NULL DEFAULT 0 CHECK (stock >= 0),
  images text[] NOT NULL DEFAULT '{}',
  is_featured boolean NOT NULL DEFAULT false,
  status public.product_status NOT NULL DEFAULT 'active',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX products_category_idx ON public.products(category_id);
CREATE INDEX products_status_idx ON public.products(status);
CREATE INDEX products_created_idx ON public.products(created_at DESC);
GRANT SELECT ON public.products TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT ALL ON public.products TO service_role;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads active products" ON public.products FOR SELECT TO anon, authenticated
  USING (status = 'active' OR public.is_staff(auth.uid()));
CREATE POLICY "Staff insert products" ON public.products FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Staff update products" ON public.products FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Staff delete products" ON public.products FOR DELETE TO authenticated USING (public.is_staff(auth.uid()));
CREATE TRIGGER products_updated BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ========== CARTS ==========
CREATE TABLE public.carts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.carts TO authenticated;
GRANT ALL ON public.carts TO service_role;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own cart" ON public.carts FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.cart_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id uuid NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  quantity int NOT NULL CHECK (quantity > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (cart_id, product_id)
);
CREATE INDEX cart_items_cart_idx ON public.cart_items(cart_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cart_items TO authenticated;
GRANT ALL ON public.cart_items TO service_role;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own cart items select" ON public.cart_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid()));
CREATE POLICY "Own cart items insert" ON public.cart_items FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid()));
CREATE POLICY "Own cart items update" ON public.cart_items FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid()));
CREATE POLICY "Own cart items delete" ON public.cart_items FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid()));
CREATE TRIGGER cart_items_updated BEFORE UPDATE ON public.cart_items FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.check_cart_stock()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_stock int; v_status public.product_status; v_name text;
BEGIN
  SELECT stock, status, name INTO v_stock, v_status, v_name FROM public.products WHERE id = NEW.product_id;
  IF v_status IS DISTINCT FROM 'active' THEN
    RAISE EXCEPTION 'This product is no longer available';
  END IF;
  IF NEW.quantity > v_stock THEN
    RAISE EXCEPTION 'Only % of "%" left in stock', v_stock, v_name;
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER cart_items_stock BEFORE INSERT OR UPDATE ON public.cart_items FOR EACH ROW EXECUTE FUNCTION public.check_cart_stock();

-- ========== WISHLISTS ==========
CREATE TABLE public.wishlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.wishlists TO authenticated;
GRANT ALL ON public.wishlists TO service_role;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own wishlist" ON public.wishlists FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.wishlist_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wishlist_id uuid NOT NULL REFERENCES public.wishlists(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (wishlist_id, product_id)
);
CREATE INDEX wishlist_items_wl_idx ON public.wishlist_items(wishlist_id);
GRANT SELECT, INSERT, DELETE ON public.wishlist_items TO authenticated;
GRANT ALL ON public.wishlist_items TO service_role;
ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own wishlist items select" ON public.wishlist_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.wishlists w WHERE w.id = wishlist_id AND w.user_id = auth.uid()));
CREATE POLICY "Own wishlist items insert" ON public.wishlist_items FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.wishlists w WHERE w.id = wishlist_id AND w.user_id = auth.uid()));
CREATE POLICY "Own wishlist items delete" ON public.wishlist_items FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.wishlists w WHERE w.id = wishlist_id AND w.user_id = auth.uid()));

-- ========== ADDRESSES ==========
CREATE TABLE public.addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  label text NOT NULL DEFAULT 'Home',
  full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 1 AND 120),
  phone text NOT NULL CHECK (char_length(phone) BETWEEN 7 AND 20),
  line1 text NOT NULL CHECK (char_length(line1) BETWEEN 1 AND 200),
  line2 text,
  city text NOT NULL CHECK (char_length(city) BETWEEN 1 AND 80),
  state text NOT NULL CHECK (char_length(state) BETWEEN 1 AND 80),
  postal_code text,
  country text NOT NULL DEFAULT 'Nigeria',
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX addresses_user_idx ON public.addresses(user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.addresses TO authenticated;
GRANT ALL ON public.addresses TO service_role;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own addresses select" ON public.addresses FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own addresses insert" ON public.addresses FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own addresses update" ON public.addresses FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own addresses delete" ON public.addresses FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE TRIGGER addresses_updated BEFORE UPDATE ON public.addresses FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.single_default_address()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.is_default THEN
    UPDATE public.addresses SET is_default = false WHERE user_id = NEW.user_id AND id <> NEW.id AND is_default;
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER addresses_default AFTER INSERT OR UPDATE OF is_default ON public.addresses FOR EACH ROW EXECUTE FUNCTION public.single_default_address();

-- ========== ORDERS ==========
CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  user_id uuid NOT NULL,
  status public.order_status NOT NULL DEFAULT 'pending',
  payment_method public.payment_method NOT NULL DEFAULT 'cod',
  payment_status public.payment_status NOT NULL DEFAULT 'unpaid',
  subtotal numeric(12,2) NOT NULL CHECK (subtotal >= 0),
  shipping_fee numeric(12,2) NOT NULL DEFAULT 0 CHECK (shipping_fee >= 0),
  total numeric(12,2) NOT NULL CHECK (total >= 0),
  customer_email text NOT NULL DEFAULT '',
  delivery_name text NOT NULL,
  delivery_phone text NOT NULL,
  delivery_line1 text NOT NULL,
  delivery_line2 text,
  delivery_city text NOT NULL,
  delivery_state text NOT NULL,
  delivery_country text NOT NULL DEFAULT 'Nigeria',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX orders_user_idx ON public.orders(user_id, created_at DESC);
CREATE INDEX orders_status_idx ON public.orders(status);
CREATE INDEX orders_created_idx ON public.orders(created_at DESC);
GRANT SELECT ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own or staff orders" ON public.orders FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_staff(auth.uid()));
CREATE TRIGGER orders_updated BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  product_image text,
  unit_price numeric(12,2) NOT NULL CHECK (unit_price >= 0),
  quantity int NOT NULL CHECK (quantity > 0),
  line_total numeric(12,2) NOT NULL CHECK (line_total >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_items_order_idx ON public.order_items(order_id);
CREATE INDEX order_items_product_idx ON public.order_items(product_id);
GRANT SELECT ON public.order_items TO authenticated;
GRANT ALL ON public.order_items TO service_role;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own or staff order items" ON public.order_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND (o.user_id = auth.uid() OR public.is_staff(auth.uid()))));

CREATE TABLE public.order_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  status public.order_status NOT NULL,
  note text,
  changed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_history_order_idx ON public.order_status_history(order_id, created_at);
GRANT SELECT ON public.order_status_history TO authenticated;
GRANT ALL ON public.order_status_history TO service_role;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own or staff order history" ON public.order_status_history FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND (o.user_id = auth.uid() OR public.is_staff(auth.uid()))));

-- ========== NOTIFICATIONS ==========
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  link text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_idx ON public.notifications(user_id, created_at DESC);
GRANT SELECT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own notifications select" ON public.notifications FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own notifications update" ON public.notifications FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own notifications delete" ON public.notifications FOR DELETE TO authenticated USING (user_id = auth.uid());

-- ========== ACTIVITY LOGS ==========
CREATE TABLE public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  actor_email text,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX activity_logs_created_idx ON public.activity_logs(created_at DESC);
GRANT SELECT ON public.activity_logs TO authenticated;
GRANT ALL ON public.activity_logs TO service_role;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Super admin reads logs" ON public.activity_logs FOR SELECT TO authenticated USING (public.is_super_admin(auth.uid()));

CREATE OR REPLACE FUNCTION public.log_activity(_action text, _entity_type text, _entity_id text, _details jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.activity_logs (actor_id, actor_email, action, entity_type, entity_id, details)
  VALUES (auth.uid(), (SELECT email FROM public.profiles WHERE id = auth.uid()), _action, _entity_type, _entity_id, COALESCE(_details, '{}'::jsonb));
END; $$;
REVOKE EXECUTE ON FUNCTION public.log_activity(text, text, text, jsonb) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.audit_catalog()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_row record; v_action text;
BEGIN
  IF TG_OP = 'DELETE' THEN v_row := OLD; v_action := 'deleted';
  ELSIF TG_OP = 'INSERT' THEN v_row := NEW; v_action := 'created';
  ELSE v_row := NEW; v_action := 'updated'; END IF;
  PERFORM public.log_activity(TG_TABLE_NAME || '.' || v_action, TG_TABLE_NAME, v_row.id::text, jsonb_build_object('name', v_row.name));
  RETURN NULL;
END; $$;
CREATE TRIGGER products_audit AFTER INSERT OR UPDATE OR DELETE ON public.products FOR EACH ROW EXECUTE FUNCTION public.audit_catalog();
CREATE TRIGGER categories_audit AFTER INSERT OR UPDATE OR DELETE ON public.categories FOR EACH ROW EXECUTE FUNCTION public.audit_catalog();

CREATE OR REPLACE FUNCTION public.audit_settings()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.log_activity('settings.updated', 'site_settings', '1', to_jsonb(NEW) - 'updated_at');
  RETURN NULL;
END; $$;
CREATE TRIGGER settings_audit AFTER UPDATE ON public.site_settings FOR EACH ROW EXECUTE FUNCTION public.audit_settings();

-- ========== NEW USER BOOTSTRAP ==========
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_first boolean;
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''), COALESCE(NEW.email, ''));
  SELECT NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'super_admin') INTO v_first;
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, CASE WHEN v_first THEN 'super_admin'::public.app_role ELSE 'customer'::public.app_role END);
  INSERT INTO public.carts (user_id) VALUES (NEW.id);
  INSERT INTO public.wishlists (user_id) VALUES (NEW.id);
  RETURN NEW;
END; $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ========== NOTIFY HELPERS ==========
CREATE OR REPLACE FUNCTION public.notify_staff(_title text, _body text, _link text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.notifications (user_id, title, body, link)
  SELECT DISTINCT ur.user_id, _title, _body, _link
  FROM public.user_roles ur JOIN public.profiles p ON p.id = ur.user_id
  WHERE ur.role IN ('admin','super_admin') AND p.is_active;
$$;
REVOKE EXECUTE ON FUNCTION public.notify_staff(text, text, text) FROM PUBLIC, anon, authenticated;

-- ========== PLACE ORDER ==========
CREATE OR REPLACE FUNCTION public.place_order(
  _full_name text, _phone text, _line1 text, _line2 text, _city text, _state text,
  _notes text, _payment_method public.payment_method
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_cart uuid;
  v_settings public.site_settings;
  v_subtotal numeric(12,2) := 0;
  v_shipping numeric(12,2);
  v_order uuid;
  v_ref text;
  v_item record;
  v_count int := 0;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Please sign in to check out'; END IF;
  IF coalesce(trim(_full_name),'') = '' OR char_length(_full_name) > 120 THEN RAISE EXCEPTION 'Please enter a valid full name'; END IF;
  IF coalesce(trim(_phone),'') = '' OR char_length(_phone) NOT BETWEEN 7 AND 20 THEN RAISE EXCEPTION 'Please enter a valid phone number'; END IF;
  IF coalesce(trim(_line1),'') = '' OR char_length(_line1) > 200 THEN RAISE EXCEPTION 'Please enter a delivery address'; END IF;
  IF coalesce(trim(_city),'') = '' OR coalesce(trim(_state),'') = '' THEN RAISE EXCEPTION 'Please enter city and state'; END IF;
  IF _notes IS NOT NULL AND char_length(_notes) > 500 THEN RAISE EXCEPTION 'Notes are too long'; END IF;

  SELECT * INTO v_settings FROM public.site_settings WHERE id = 1;
  IF _payment_method = 'cod' AND NOT v_settings.cod_enabled THEN
    RAISE EXCEPTION 'Cash on delivery is currently unavailable';
  END IF;
  IF _payment_method <> 'cod' THEN
    RAISE EXCEPTION 'Online payment is not available yet';
  END IF;

  SELECT id INTO v_cart FROM public.carts WHERE user_id = v_uid;
  IF v_cart IS NULL THEN RAISE EXCEPTION 'Your cart is empty'; END IF;

  -- Lock products and validate stock
  FOR v_item IN
    SELECT ci.quantity, p.id AS product_id, p.name, p.price, p.stock, p.status, p.images
    FROM public.cart_items ci JOIN public.products p ON p.id = ci.product_id
    WHERE ci.cart_id = v_cart
    ORDER BY p.id
    FOR UPDATE OF p
  LOOP
    v_count := v_count + 1;
    IF v_item.status <> 'active' THEN RAISE EXCEPTION '"%" is no longer available', v_item.name; END IF;
    IF v_item.quantity > v_item.stock THEN RAISE EXCEPTION 'Only % of "%" left in stock', v_item.stock, v_item.name; END IF;
    v_subtotal := v_subtotal + v_item.price * v_item.quantity;
  END LOOP;
  IF v_count = 0 THEN RAISE EXCEPTION 'Your cart is empty'; END IF;

  v_shipping := CASE WHEN v_settings.free_shipping_threshold > 0 AND v_subtotal >= v_settings.free_shipping_threshold THEN 0 ELSE v_settings.shipping_fee END;

  LOOP
    v_ref := 'ABS-' || to_char(now(), 'YYMMDD') || '-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.orders WHERE reference = v_ref);
  END LOOP;

  INSERT INTO public.orders (reference, user_id, payment_method, subtotal, shipping_fee, total, customer_email,
    delivery_name, delivery_phone, delivery_line1, delivery_line2, delivery_city, delivery_state, notes)
  VALUES (v_ref, v_uid, _payment_method, v_subtotal, v_shipping, v_subtotal + v_shipping,
    COALESCE((SELECT email FROM public.profiles WHERE id = v_uid), ''),
    trim(_full_name), trim(_phone), trim(_line1), NULLIF(trim(coalesce(_line2,'')), ''), trim(_city), trim(_state), NULLIF(trim(coalesce(_notes,'')), ''))
  RETURNING id INTO v_order;

  INSERT INTO public.order_items (order_id, product_id, product_name, product_image, unit_price, quantity, line_total)
  SELECT v_order, p.id, p.name, p.images[1], p.price, ci.quantity, p.price * ci.quantity
  FROM public.cart_items ci JOIN public.products p ON p.id = ci.product_id
  WHERE ci.cart_id = v_cart;

  -- Cash on delivery confirms the order now, so stock is reserved immediately.
  UPDATE public.products p SET stock = p.stock - ci.quantity
  FROM public.cart_items ci WHERE ci.cart_id = v_cart AND ci.product_id = p.id;

  DELETE FROM public.cart_items WHERE cart_id = v_cart;

  INSERT INTO public.order_status_history (order_id, status, note, changed_by) VALUES (v_order, 'pending', 'Order placed', v_uid);
  INSERT INTO public.notifications (user_id, title, body, link)
  VALUES (v_uid, 'Order confirmed', 'Your order ' || v_ref || ' has been received.', '/account/orders/' || v_order);
  PERFORM public.notify_staff('New order ' || v_ref, 'A new order was placed.', '/admin/orders/' || v_order);

  RETURN v_order;
END; $$;
REVOKE EXECUTE ON FUNCTION public.place_order(text, text, text, text, text, text, text, public.payment_method) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_order(text, text, text, text, text, text, text, public.payment_method) TO authenticated;

-- ========== ORDER STATUS ==========
CREATE OR REPLACE FUNCTION public.order_transition_allowed(_from public.order_status, _to public.order_status)
RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE _from
    WHEN 'pending' THEN _to IN ('processing','shipped','cancelled')
    WHEN 'processing' THEN _to IN ('shipped','cancelled')
    WHEN 'shipped' THEN _to IN ('delivered','cancelled')
    ELSE false
  END
$$;

CREATE OR REPLACE FUNCTION public.update_order_status(_order_id uuid, _status public.order_status, _note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_order public.orders;
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  SELECT * INTO v_order FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF v_order.id IS NULL THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF NOT public.order_transition_allowed(v_order.status, _status) THEN
    RAISE EXCEPTION 'Cannot change order from % to %', v_order.status, _status;
  END IF;
  IF _note IS NOT NULL AND char_length(_note) > 500 THEN RAISE EXCEPTION 'Note is too long'; END IF;

  IF _status = 'cancelled' THEN
    UPDATE public.products p SET stock = p.stock + oi.quantity
    FROM public.order_items oi WHERE oi.order_id = _order_id AND oi.product_id = p.id;
  END IF;

  UPDATE public.orders SET status = _status,
    payment_status = CASE WHEN _status = 'delivered' AND payment_method = 'cod' THEN 'paid'::public.payment_status ELSE payment_status END
  WHERE id = _order_id;

  INSERT INTO public.order_status_history (order_id, status, note, changed_by) VALUES (_order_id, _status, NULLIF(trim(coalesce(_note,'')), ''), auth.uid());
  INSERT INTO public.notifications (user_id, title, body, link)
  VALUES (v_order.user_id, 'Order ' || v_order.reference || ' is now ' || _status::text,
    COALESCE(NULLIF(trim(coalesce(_note,'')), ''), 'Your order status has been updated.'), '/account/orders/' || _order_id);
  PERFORM public.log_activity('order.status_changed', 'orders', _order_id::text,
    jsonb_build_object('reference', v_order.reference, 'from', v_order.status, 'to', _status));
END; $$;
REVOKE EXECUTE ON FUNCTION public.update_order_status(uuid, public.order_status, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_order_status(uuid, public.order_status, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.cancel_my_order(_order_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_order public.orders;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = _order_id AND user_id = auth.uid() FOR UPDATE;
  IF v_order.id IS NULL THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF v_order.status <> 'pending' THEN RAISE EXCEPTION 'Only pending orders can be cancelled'; END IF;
  UPDATE public.products p SET stock = p.stock + oi.quantity
  FROM public.order_items oi WHERE oi.order_id = _order_id AND oi.product_id = p.id;
  UPDATE public.orders SET status = 'cancelled' WHERE id = _order_id;
  INSERT INTO public.order_status_history (order_id, status, note, changed_by) VALUES (_order_id, 'cancelled', 'Cancelled by customer', auth.uid());
  PERFORM public.notify_staff('Order ' || v_order.reference || ' cancelled', 'The customer cancelled this order.', '/admin/orders/' || _order_id);
END; $$;
REVOKE EXECUTE ON FUNCTION public.cancel_my_order(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_my_order(uuid) TO authenticated;

-- ========== ROLE MANAGEMENT ==========
CREATE OR REPLACE FUNCTION public.set_user_role(_user_id uuid, _role public.app_role)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_old text;
BEGIN
  IF NOT public.is_super_admin(auth.uid()) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF _user_id = auth.uid() THEN RAISE EXCEPTION 'You cannot change your own role'; END IF;
  SELECT string_agg(role::text, ',') INTO v_old FROM public.user_roles WHERE user_id = _user_id;
  DELETE FROM public.user_roles WHERE user_id = _user_id;
  INSERT INTO public.user_roles (user_id, role) VALUES (_user_id, _role);
  PERFORM public.log_activity('user.role_changed', 'profiles', _user_id::text,
    jsonb_build_object('from', v_old, 'to', _role, 'email', (SELECT email FROM public.profiles WHERE id = _user_id)));
END; $$;
REVOKE EXECUTE ON FUNCTION public.set_user_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_user_role(uuid, public.app_role) TO authenticated;

CREATE OR REPLACE FUNCTION public.list_users_with_roles()
RETURNS TABLE (id uuid, full_name text, email text, phone text, is_active boolean, created_at timestamptz, role public.app_role, order_count bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_super_admin(auth.uid()) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  RETURN QUERY
  SELECT p.id, p.full_name, p.email, p.phone, p.is_active, p.created_at,
    (SELECT ur.role FROM public.user_roles ur WHERE ur.user_id = p.id
      ORDER BY CASE ur.role WHEN 'super_admin' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END LIMIT 1),
    (SELECT count(*) FROM public.orders o WHERE o.user_id = p.id)
  FROM public.profiles p ORDER BY p.created_at DESC;
END; $$;
REVOKE EXECUTE ON FUNCTION public.list_users_with_roles() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_users_with_roles() TO authenticated;

-- ========== DASHBOARD STATS ==========
CREATE OR REPLACE FUNCTION public.get_admin_stats()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_low int;
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  SELECT low_stock_threshold INTO v_low FROM public.site_settings WHERE id = 1;
  RETURN jsonb_build_object(
    'total_products', (SELECT count(*) FROM public.products WHERE status <> 'archived'),
    'pending_orders', (SELECT count(*) FROM public.orders WHERE status = 'pending'),
    'processing_orders', (SELECT count(*) FROM public.orders WHERE status = 'processing'),
    'shipped_orders', (SELECT count(*) FROM public.orders WHERE status = 'shipped'),
    'delivered_orders', (SELECT count(*) FROM public.orders WHERE status = 'delivered'),
    'low_stock_products', (SELECT count(*) FROM public.products WHERE status = 'active' AND stock <= v_low),
    'revenue', (SELECT COALESCE(sum(total),0) FROM public.orders WHERE status <> 'cancelled'),
    'orders_today', (SELECT count(*) FROM public.orders WHERE created_at >= date_trunc('day', now()))
  );
END; $$;
REVOKE EXECUTE ON FUNCTION public.get_admin_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_stats() TO authenticated;

CREATE OR REPLACE FUNCTION public.get_platform_stats()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_super_admin(auth.uid()) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  RETURN jsonb_build_object(
    'total_revenue', (SELECT COALESCE(sum(total),0) FROM public.orders WHERE status <> 'cancelled'),
    'collected_revenue', (SELECT COALESCE(sum(total),0) FROM public.orders WHERE payment_status = 'paid'),
    'total_orders', (SELECT count(*) FROM public.orders),
    'total_customers', (SELECT count(DISTINCT user_id) FROM public.user_roles WHERE role = 'customer'),
    'total_admins', (SELECT count(DISTINCT user_id) FROM public.user_roles WHERE role IN ('admin','super_admin')),
    'total_products', (SELECT count(*) FROM public.products WHERE status <> 'archived'),
    'avg_order_value', (SELECT COALESCE(round(avg(total),2),0) FROM public.orders WHERE status <> 'cancelled')
  );
END; $$;
REVOKE EXECUTE ON FUNCTION public.get_platform_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_platform_stats() TO authenticated;

CREATE OR REPLACE FUNCTION public.get_sales_by_day(_days int)
RETURNS TABLE (day date, revenue numeric, orders bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  RETURN QUERY
  SELECT d::date,
    COALESCE((SELECT sum(o.total) FROM public.orders o WHERE o.status <> 'cancelled' AND o.created_at::date = d::date), 0),
    (SELECT count(*) FROM public.orders o WHERE o.created_at::date = d::date)
  FROM generate_series(current_date - (LEAST(GREATEST(_days,1),365) - 1), current_date, interval '1 day') d
  ORDER BY 1;
END; $$;
REVOKE EXECUTE ON FUNCTION public.get_sales_by_day(int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_sales_by_day(int) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_top_products(_limit int)
RETURNS TABLE (product_name text, units bigint, revenue numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  RETURN QUERY
  SELECT oi.product_name, sum(oi.quantity)::bigint, sum(oi.line_total)
  FROM public.order_items oi JOIN public.orders o ON o.id = oi.order_id
  WHERE o.status <> 'cancelled'
  GROUP BY oi.product_name ORDER BY 3 DESC LIMIT LEAST(GREATEST(_limit,1),50);
END; $$;
REVOKE EXECUTE ON FUNCTION public.get_top_products(int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_top_products(int) TO authenticated;

-- Helper for the app to know the caller's role
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS public.app_role LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE
    WHEN public.is_super_admin(auth.uid()) THEN 'super_admin'::public.app_role
    WHEN public.is_staff(auth.uid()) THEN 'admin'::public.app_role
    ELSE 'customer'::public.app_role END
$$;
GRANT EXECUTE ON FUNCTION public.get_my_role() TO authenticated;

-- ========== STORAGE POLICIES (bucket created separately) ==========
CREATE POLICY "Staff upload product images" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'product-images' AND public.is_staff(auth.uid()));
CREATE POLICY "Staff update product images" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'product-images' AND public.is_staff(auth.uid()));
CREATE POLICY "Staff delete product images" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'product-images' AND public.is_staff(auth.uid()));
CREATE POLICY "Public read product images" ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'product-images');

-- ========== SEED CATALOG ==========
INSERT INTO public.categories (name, slug, description) VALUES
  ('Electronics', 'electronics', 'Gadgets and audio for everyday life.'),
  ('Fashion', 'fashion', 'Bags, watches and wearable essentials.'),
  ('Home & Living', 'home-living', 'Pieces that make a house feel like home.'),
  ('Beauty', 'beauty', 'Skincare and self-care staples.');

INSERT INTO public.products (name, slug, description, price, compare_at_price, category_id, stock, images, is_featured) VALUES
  ('Wireless Headphones', 'wireless-headphones', 'Over-ear wireless headphones with soft cushions, deep bass and up to 30 hours of battery life.', 45000, 52000, (SELECT id FROM public.categories WHERE slug='electronics'), 24, ARRAY['/images/products/headphones.jpg'], true),
  ('Smart Watch', 'smart-watch', 'Track steps, heart rate and sleep. Water resistant with a 7-day battery.', 38500, NULL, (SELECT id FROM public.categories WHERE slug='electronics'), 15, ARRAY['/images/products/smartwatch.jpg'], true),
  ('Leather Tote Bag', 'leather-tote-bag', 'Roomy everyday tote in soft tan leather with an inner zip pocket.', 32000, 36000, (SELECT id FROM public.categories WHERE slug='fashion'), 12, ARRAY['/images/products/tote.jpg'], true),
  ('Classic Sneakers', 'classic-sneakers', 'Clean white low-top sneakers with a cushioned sole for all-day comfort.', 27500, NULL, (SELECT id FROM public.categories WHERE slug='fashion'), 30, ARRAY['/images/products/sneakers.jpg'], false),
  ('Ceramic Vase Set', 'ceramic-vase-set', 'Set of two matte ceramic vases in sage and cream. Handmade.', 18000, NULL, (SELECT id FROM public.categories WHERE slug='home-living'), 8, ARRAY['/images/products/vases.jpg'], true),
  ('Scented Soy Candle', 'scented-soy-candle', 'Hand-poured soy candle with notes of fig and cedar. 40-hour burn.', 9500, NULL, (SELECT id FROM public.categories WHERE slug='home-living'), 40, ARRAY['/images/products/candle.jpg'], false),
  ('Glow Face Serum', 'glow-face-serum', 'Lightweight vitamin C serum for brighter, even-toned skin. 30ml.', 14500, 17000, (SELECT id FROM public.categories WHERE slug='beauty'), 3, ARRAY['/images/products/serum.jpg'], false);