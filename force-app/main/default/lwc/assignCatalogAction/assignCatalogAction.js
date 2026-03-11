import { LightningElement, api, track, wire } from 'lwc';
import { CloseActionScreenEvent } from 'lightning/actions';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import { getRecord } from 'lightning/uiRecordApi';
import getCatalogMapping from '@salesforce/apex/ProductFamilyAssignerController.getCatalogMapping';
import assignCatalog from '@salesforce/apex/ProductFamilyAssignerController.assignCatalog';

export default class AssignCatalogAction extends LightningElement {

    @api recordId;

    @track isLoading = false;
    @track catalogMappedField = '';
    @track catalogFieldValue = '';
    @track hasError = false; 
    @track errorMessage = '';

    fieldApiPath = null;

    connectedCallback() {
        this.isLoading = true;
        getCatalogMapping({ productId: this.recordId })
            .then(result => {
                console.log('Catalog result: ' + JSON.stringify(result));
                this.catalogMappedField = result.catalogMappedField || 'Not Mapped';
                this.catalogFieldValue  = result.catalogFieldValue  || '';
                if (this.catalogMappedField && this.catalogMappedField !== 'Not Mapped') {
                    this.fieldApiPath = 'Product2.' + this.catalogMappedField;
                }
            })
            .catch(error => {
                this.hasError = true;
                this.errorMessage = 'Failed to load catalog mapping.';
                console.error(error);
            })
            .finally(() => {
                this.isLoading = false;
            });
    }

    @wire(getRecord, { recordId: '$recordId', fields: '$fieldApiPath' })
    wiredRecord({ data, error }) {
        if (data && this.catalogMappedField) {
            try {
                this.catalogFieldValue = data.fields[this.catalogMappedField]?.value || '';
                console.log('Wire catalog value: ' + this.catalogFieldValue);
            } catch(e) {
                console.error('Wire error', e);
            }
        }
    }

    handleAssign() {
        if (!this.catalogFieldValue) {
            this.hasError = true;
            this.errorMessage = 'No Catalog value found on this Product.';
            return;
        }
        this.isLoading = true;
        assignCatalog({ productId: this.recordId, catalogValue: this.catalogFieldValue })
            .then(() => {
                this.dispatchEvent(new ShowToastEvent({
                    title: 'Success',
                    message: 'Catalog assigned successfully!',
                    variant: 'success'
                }));
                this.dispatchEvent(new CloseActionScreenEvent());
            })
            .catch(error => {
                this.hasError = true;
                this.errorMessage = 'Failed to assign Catalog.';
                console.error(error);
            })
            .finally(() => {
                this.isLoading = false;
            });
    }

    handleCancel() {
        this.dispatchEvent(new CloseActionScreenEvent());
    }
}