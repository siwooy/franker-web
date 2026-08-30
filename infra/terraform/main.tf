data "oci_identity_availability_domains" "ads" {
  compartment_id = var.tenancy_ocid
}

locals {
  ad = data.oci_identity_availability_domains.ads.availability_domains[var.availability_domain_index].name
}

# Ubuntu 22.04 for the chosen shape. Filtering by shape is what picks aarch64
# images for A1 and x86 images for E-series — there is nothing else to change.
data "oci_core_images" "ubuntu" {
  compartment_id           = var.compartment_ocid
  operating_system         = "Canonical Ubuntu"
  operating_system_version = "22.04"
  shape                    = var.instance_shape
  sort_by                  = "TIMECREATED"
  sort_order               = "DESC"
}

# ---- network ---------------------------------------------------------------

resource "oci_core_vcn" "this" {
  compartment_id = var.compartment_ocid
  display_name   = "${var.name}-vcn"
  cidr_blocks    = [var.vcn_cidr]
  dns_label      = replace(var.name, "-", "")
}

resource "oci_core_internet_gateway" "this" {
  compartment_id = var.compartment_ocid
  vcn_id         = oci_core_vcn.this.id
  display_name   = "${var.name}-igw"
  enabled        = true
}

resource "oci_core_route_table" "public" {
  compartment_id = var.compartment_ocid
  vcn_id         = oci_core_vcn.this.id
  display_name   = "${var.name}-rt"

  route_rules {
    destination       = "0.0.0.0/0"
    network_entity_id = oci_core_internet_gateway.this.id
  }
}

resource "oci_core_security_list" "public" {
  compartment_id = var.compartment_ocid
  vcn_id         = oci_core_vcn.this.id
  display_name   = "${var.name}-sl"

  egress_security_rules {
    destination = "0.0.0.0/0"
    protocol    = "all"
  }

  # ssh, restricted to the operator
  ingress_security_rules {
    protocol = "6"
    source   = var.ssh_ingress_cidr
    tcp_options {
      min = 22
      max = 22
    }
  }

  dynamic "ingress_security_rules" {
    for_each = var.open_http_to_world ? [80, 443] : []
    content {
      protocol = "6"
      source   = "0.0.0.0/0"
      tcp_options {
        min = ingress_security_rules.value
        max = ingress_security_rules.value
      }
    }
  }

  # Nothing else is reachable. Kong (8000), Postgres (5432) and Studio (3000)
  # stay on the box; get to them with an ssh tunnel.
}

resource "oci_core_subnet" "public" {
  compartment_id             = var.compartment_ocid
  vcn_id                     = oci_core_vcn.this.id
  cidr_block                 = var.subnet_cidr
  display_name               = "${var.name}-subnet"
  dns_label                  = "public"
  route_table_id             = oci_core_route_table.public.id
  security_list_ids          = [oci_core_security_list.public.id]
  prohibit_public_ip_on_vnic = false
}

# ---- storage for Postgres + uploaded files ---------------------------------

resource "oci_core_volume" "data" {
  compartment_id      = var.compartment_ocid
  availability_domain = local.ad
  display_name        = "${var.name}-data"
  size_in_gbs         = var.data_volume_gb
}

resource "oci_core_volume_attachment" "data" {
  attachment_type = "paravirtualized"
  instance_id     = oci_core_instance.this.id
  volume_id       = oci_core_volume.data.id
  # paravirtualized lands at /dev/oracleoci/oraclevdb with no in-guest iSCSI setup
}

# ---- the box ---------------------------------------------------------------

resource "oci_core_instance" "this" {
  compartment_id      = var.compartment_ocid
  availability_domain = local.ad
  display_name        = "${var.name}-supabase"
  shape               = var.instance_shape

  shape_config {
    ocpus         = var.instance_ocpus
    memory_in_gbs = var.instance_memory_gb
  }

  source_details {
    source_type             = "image"
    source_id               = data.oci_core_images.ubuntu.images[0].id
    boot_volume_size_in_gbs = var.boot_volume_gb
  }

  create_vnic_details {
    subnet_id        = oci_core_subnet.public.id
    assign_public_ip = true
    hostname_label   = var.name
  }

  metadata = {
    ssh_authorized_keys = var.ssh_public_key
    user_data = base64encode(templatefile("${path.module}/cloud-init.yaml", {
      domain            = var.domain
      acme_email        = var.acme_email
      supabase_ref      = var.supabase_ref
      studio_enabled    = var.studio_enabled
      enable_backups    = var.enable_backups
      backup_bucket     = var.backup_bucket
      backup_retention  = var.backup_retention_days
      region            = var.region
    }))
  }

  lifecycle {
    # A new Ubuntu image should not silently rebuild the database host.
    ignore_changes = [source_details[0].source_id]
  }
}

# ---- a public IP that survives a rebuild -----------------------------------

data "oci_core_vnic_attachments" "this" {
  compartment_id = var.compartment_ocid
  instance_id    = oci_core_instance.this.id
}

data "oci_core_private_ips" "this" {
  vnic_id = data.oci_core_vnic_attachments.this.vnic_attachments[0].vnic_id
}

resource "oci_core_public_ip" "this" {
  compartment_id = var.compartment_ocid
  display_name   = "${var.name}-ip"
  lifetime       = "RESERVED"
  private_ip_id  = data.oci_core_private_ips.this.private_ips[0].id
}

# ---- backups ---------------------------------------------------------------

data "oci_objectstorage_namespace" "ns" {
  count          = var.enable_backups ? 1 : 0
  compartment_id = var.compartment_ocid
}

resource "oci_objectstorage_bucket" "backups" {
  count          = var.enable_backups ? 1 : 0
  compartment_id = var.compartment_ocid
  namespace      = data.oci_objectstorage_namespace.ns[0].namespace
  name           = var.backup_bucket
  access_type    = "NoPublicAccess"
  versioning     = "Enabled"
}

# The instance authenticates to Object Storage as itself — no keys on disk.
resource "oci_identity_dynamic_group" "instances" {
  count          = var.enable_backups && var.create_iam ? 1 : 0
  compartment_id = var.tenancy_ocid
  name           = "${var.name}-instances"
  description    = "franker supabase host"
  matching_rule  = "ALL {instance.id = '${oci_core_instance.this.id}'}"
}

resource "oci_identity_policy" "backups" {
  count          = var.enable_backups && var.create_iam ? 1 : 0
  compartment_id = var.compartment_ocid
  name           = "${var.name}-backups"
  description    = "let the franker host write database dumps"
  statements = [
    "Allow dynamic-group ${oci_identity_dynamic_group.instances[0].name} to manage objects in compartment id ${var.compartment_ocid} where target.bucket.name = '${var.backup_bucket}'",
    "Allow dynamic-group ${oci_identity_dynamic_group.instances[0].name} to read buckets in compartment id ${var.compartment_ocid}",
  ]
}
