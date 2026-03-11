import { LightningElement, track } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';

import getProducts            from '@salesforce/apex/ProductCatalogManagerCtrl.getProducts';
import getCatalogs            from '@salesforce/apex/ProductCatalogManagerCtrl.getCatalogs';
import getCategoriesByCatalog from '@salesforce/apex/ProductCatalogManagerCtrl.getCategoriesByCatalog';
import getProductDetails      from '@salesforce/apex/ProductCatalogManagerCtrl.getProductDetails';
import createCatalog          from '@salesforce/apex/ProductCatalogManagerCtrl.createCatalog';
import createCategory         from '@salesforce/apex/ProductCatalogManagerCtrl.createCategory';
import updateProductCategory  from '@salesforce/apex/ProductCatalogManagerCtrl.updateProductCategory';

export default class ProductCatalogManager extends LightningElement {

    // ── Selections ─────────────────────────────────────────────
    @track selectedProductId   = '';
    @track selectedCatalogId   = '';
    @track selectedCategoryId  = '';
    @track selectedCatalogName = '';
    @track selectedCategoryName = '';

    // ── Dropdown options ───────────────────────────────────────
    @track productOptions  = [];
    @track catalogOptions  = [];
    @track categoryOptions = [];

    // ── Current product state ──────────────────────────────────
    @track currentProduct = null;
    // Junction values
    @track currentCategoryName = 'Not assigned';
    @track currentCatalogName  = 'Not assigned';
    // Raw Product2 field values (Product_Category__c / Product_Family__c)
    @track fieldCatalogValue  = 'Not set';
    @track fieldCategoryValue = 'Not set';

    // ── UI state ───────────────────────────────────────────────
    @track loadingProduct = false;
    @track saving         = false;
    @track statusMessage  = '';
    @track statusIsError  = false;

    // ── Modals ─────────────────────────────────────────────────
    @track showNewCatalogModal  = false;
    @track showNewCategoryModal = false;
    @track newCatalogName  = '';
    @track newCatalogCode  = '';
    @track newCatalogType  = 'Sales';
    @track newCategoryName = '';
    @track newCategoryCode = '';

    // ── Lifecycle ──────────────────────────────────────────────
    connectedCallback() {
        this.loadProducts();
        this.loadCatalogs();
    }

    loadProducts() {
        getProducts()
            .then(data => {
                this.productOptions = [
                    { label: '-- Select Product --', value: '' },
                    ...data.map(p => ({ label: p.Name, value: p.Id }))
                ];
            })
            .catch(err => this.toast('Error loading products', this.errMsg(err), 'error'));
    }

    loadCatalogs() {
        getCatalogs()
            .then(data => {
                this.catalogOptions = [
                    { label: '-- Select Catalog --', value: '' },
                    ...data.map(c => ({ label: c.Name, value: c.Id }))
                ];
            })
            .catch(err => this.toast('Error loading catalogs', this.errMsg(err), 'error'));
    }

    // ── Product selected ───────────────────────────────────────
    handleProductChange(event) {
        this.selectedProductId   = event.detail.value;
        this.currentProduct      = null;
        this.statusMessage       = '';
        this.selectedCatalogId   = '';
        this.selectedCategoryId  = '';
        this.categoryOptions     = [];

        if (!this.selectedProductId) return;

        this.loadingProduct = true;
        getProductDetails({ productId: this.selectedProductId })
            .then(data => {
                this.currentProduct       = data;
                this.currentCategoryName  = data.categoryName  || 'Not assigned';
                this.currentCatalogName   = data.catalogName   || 'Not assigned';
                this.fieldCatalogValue    = data.productCatalogField  || 'Not set'; // Product_Category__c
                this.fieldCategoryValue   = data.productCategoryField || 'Not set'; // Product_Family__c

                // Pre-fill dropdowns with current values
                if (data.catalogId) {
                    this.selectedCatalogId   = data.catalogId;
                    this.selectedCatalogName = data.catalogName;
                    this.loadCategoriesFor(data.catalogId, data.categoryId);
                }
                if (data.categoryId) {
                    this.selectedCategoryId   = data.categoryId;
                    this.selectedCategoryName = data.categoryName;
                }
            })
            .catch(err => this.toast('Error loading product', this.errMsg(err), 'error'))
            .finally(() => { this.loadingProduct = false; });
    }

    // ── Catalog dropdown ───────────────────────────────────────
    handleCatalogChange(event) {
        this.selectedCatalogId   = event.detail.value;
        this.selectedCategoryId  = '';
        this.categoryOptions     = [];
        const opt = this.catalogOptions.find(o => o.value === this.selectedCatalogId);
        this.selectedCatalogName = opt ? opt.label : '';
        if (this.selectedCatalogId) this.loadCategoriesFor(this.selectedCatalogId, null);
    }

    loadCategoriesFor(catalogId, preSelectCategoryId) {
        getCategoriesByCatalog({ catalogId })
            .then(data => {
                this.categoryOptions = [
                    { label: '-- Select Category --', value: '' },
                    ...data.map(c => ({ label: c.Name, value: c.Id }))
                ];
                if (preSelectCategoryId) {
                    this.selectedCategoryId = preSelectCategoryId;
                }
            })
            .catch(err => this.toast('Error loading categories', this.errMsg(err), 'error'));
    }

    // ── Category dropdown ──────────────────────────────────────
    handleCategoryChange(event) {
        this.selectedCategoryId = event.detail.value;
        const opt = this.categoryOptions.find(o => o.value === this.selectedCategoryId);
        this.selectedCategoryName = opt ? opt.label : '';
    }

    // ── Computed ───────────────────────────────────────────────
    get isCategoryDisabled() { return !this.selectedCatalogId; }
    get isApplyDisabled()    { return !this.selectedProductId || !this.selectedCategoryId || this.saving; }

    // Mismatch: Product_Category__c field vs the selected Catalog name
    get catalogMismatch() {
        return this.currentProduct &&
               this.fieldCatalogValue !== 'Not set' &&
               this.selectedCatalogName &&
               this.fieldCatalogValue !== this.selectedCatalogName;
    }

    // Mismatch: Product_Family__c field vs the selected Category name
    get categoryMismatch() {
        return this.currentProduct &&
               this.fieldCategoryValue !== 'Not set' &&
               this.selectedCategoryName &&
               this.fieldCategoryValue !== this.selectedCategoryName;
    }

    get hasMismatch()       { return this.catalogMismatch || this.categoryMismatch; }

    get categoryAssigned()  { return !!(this.currentProduct && this.currentProduct.categoryId); }
    get catalogAssigned()   { return !!(this.currentProduct && this.currentProduct.catalogId); }

    get categoryBadge()     { return this.categoryAssigned ? '✔ Assigned' : '✘ Missing'; }
    get catalogBadge()      { return this.catalogAssigned  ? '✔ Assigned' : '✘ Missing'; }
    get categoryRowClass()  { return this.categoryAssigned ? 'status-row ok' : 'status-row missing'; }
    get catalogRowClass()   { return this.catalogAssigned  ? 'status-row ok' : 'status-row missing'; }
    get statusBoxClass()    { return this.statusIsError ? 'msg-box error' : 'msg-box success'; }

    // ── Apply ──────────────────────────────────────────────────
    handleApplyChanges() {
        this.saving = true;
        this.statusMessage = '';

        updateProductCategory({
            productId    : this.selectedProductId,
            categoryId   : this.selectedCategoryId,
            catalogName  : this.selectedCatalogName,   // → Product_Category__c
            categoryName : this.selectedCategoryName   // → Product_Family__c
        })
        .then(() => {
            this.statusMessage = `✅ Done! Category → "${this.selectedCategoryName}" | Catalog → "${this.selectedCatalogName}"`;
            this.statusIsError = false;
            this.toast('Success', 'Product updated successfully!', 'success');
            // Refresh product card
            this.handleProductChange({ detail: { value: this.selectedProductId } });
        })
        .catch(err => {
            this.statusMessage = `❌ ${this.errMsg(err)}`;
            this.statusIsError = true;
        })
        .finally(() => { this.saving = false; });
    }

    // ── New Catalog modal ──────────────────────────────────────
    openNewCatalogModal()        { this.showNewCatalogModal = true; }
    closeNewCatalogModal()       { this.showNewCatalogModal = false; this.newCatalogName = ''; this.newCatalogCode = ''; this.newCatalogType = 'Sales'; }
    handleNewCatalogName(e)      { this.newCatalogName = e.detail.value; }
    handleNewCatalogCode(e)      { this.newCatalogCode = e.detail.value; }
    handleNewCatalogType(e)      { this.newCatalogType = e.detail.value; }

    handleCreateCatalog() {
        if (!this.newCatalogName) { this.toast('Required', 'Catalog name is required', 'error'); return; }
        createCatalog({ name: this.newCatalogName, code: this.newCatalogCode, type: this.newCatalogType })
            .then(newId => {
                const label = this.newCatalogName;
                this.catalogOptions = [...this.catalogOptions, { label, value: newId }];
                this.selectedCatalogId   = newId;
                this.selectedCatalogName = label;
                this.loadCategoriesFor(newId, null);
                this.closeNewCatalogModal();
                this.toast('Created', `Catalog "${label}" created`, 'success');
            })
            .catch(err => this.toast('Error', this.errMsg(err), 'error'));
    }

    // ── New Category modal ─────────────────────────────────────
    openNewCategoryModal()       { this.showNewCategoryModal = true; }
    closeNewCategoryModal()      { this.showNewCategoryModal = false; this.newCategoryName = ''; this.newCategoryCode = ''; }
    handleNewCategoryName(e)     { this.newCategoryName = e.detail.value; }
    handleNewCategoryCode(e)     { this.newCategoryCode = e.detail.value; }

    handleCreateCategory() {
        if (!this.newCategoryName) { this.toast('Required', 'Category name is required', 'error'); return; }
        createCategory({ name: this.newCategoryName, code: this.newCategoryCode, catalogId: this.selectedCatalogId })
            .then(newId => {
                const label = this.newCategoryName;
                this.categoryOptions = [...this.categoryOptions, { label, value: newId }];
                this.selectedCategoryId   = newId;
                this.selectedCategoryName = label;
                this.closeNewCategoryModal();
                this.toast('Created', `Category "${label}" created`, 'success');
            })
            .catch(err => this.toast('Error', this.errMsg(err), 'error'));
    }

    // ── Catalog type options ───────────────────────────────────
    get catalogTypeOptions() {
        return [
            { label: 'Sales',    value: 'Sales' },
            { label: 'Purchase', value: 'Purchase' },
            { label: 'Service',  value: 'Service' },
        ];
    }

    // ── Helpers ────────────────────────────────────────────────
    toast(title, message, variant) {
        this.dispatchEvent(new ShowToastEvent({ title, message, variant }));
    }
    errMsg(err) {
        return (err && err.body && err.body.message) ? err.body.message
             : (err && err.message) ? err.message
             : JSON.stringify(err);
    }
}